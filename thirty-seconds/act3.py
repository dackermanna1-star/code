"""The good fortnight, and then the edges of it."""
from engine import *
from act1 import city, wallphone

# ------------------------------------------------------------------ small powers
def panel(c, x, y, w, h, r=26):
    p = skia.Path(); p.addRoundRect(skia.Rect.MakeXYWH(x, y, w, h), r, r); return clip(c, p)

@scene("w1", -.9, 1.5, "iris")
def fortnight(c, T):
    """Three small victories."""
    sky(c, [(0, "#A9CDEB"), (.6, "#FCE3C4"), (1, "#FFC98F")]); glow(c, 1500, 300, 900, "#FFF6DF", .22)
    for i in range(5): x = (i * 470 + T.g * 14) % 2500 - 300; [circ(c, x + d, 230 + i * 37 % 140 + e, q, "#FFFFFF", .42) for d, e, q in ((-60, 12, 44), (0, -8, 66), (66, 10, 48))]
    hills(c, 860, 36, 91, "#8FBFA0"); hills(c, 940, 22, 92, "#5E9C8A")
    ks = [ease5(T.b("w2"), -1.0, .3), ease5(T.w("w2", "lift"), -1.0, .1), ease5(T.w("w2", "umbrella"), -1.1, .1)]
    walker(c, lerp(-100, 960, ease(T.t, 0, 5.2)) + 1300 * ks[0], 905, 1.0, YOU, T.g * .75, stride=1 - ks[0] * .0, hd=dict(mouth=.7, look=(.3, -.4)))
    if ks[0] <= 0: return
    X = [120, 700, 1280]; w, h = 520, 760; y = 160
    for i in range(3):
        k = ks[i]; yy = y + (1 - k) * 1000
        if k <= 0: continue
        rect(c, X[i] + 8, yy + 16, w, h, INK, .22, r=30)
        with panel(c, X[i], yy, w, h):
            c.save(); c.translate(X[i], yy); (toast, liftdoors, umbrella)[i](c, T, w, h); c.restore()

def toast(c, T, w, h):
    q = T.b("w2"); rect(c, 0, 0, w, h, lin(0, 0, 0, h, [(0, "#F6D9A8"), (1, "#E8A87C")])); rect(c, 0, 560, w, 220, "#8A5B50")
    pop = eout(q, .5, .9); g = 1 - ease(q, .3, .8)
    with layer(c, .8 * g, tint=CYAN):                    # the burnt one that won't happen
        for i in range(5): u = (T.g * .5 + i / 5) % 1; circ(c, 260 + 40 * math.sin(u * 6 + i), 330 - 260 * u, 20 + 40 * u, "#6F7898", .5 * (1 - u))
        rect(c, 150, 300, 220, 130, "#2A2140", r=30)
    rect(c, 160, 330 - 90 * pop + 26 * ein(q, .9, 1.4), 200, 190, "#C98A4E", r=30); rect(c, 176, 346 - 90 * pop + 26 * ein(q, .9, 1.4), 168, 150, "#F2C98A", r=22)
    rect(c, 90, 400, 340, 190, lin(90, 0, 430, 0, [(0, "#D5DAEE"), (1, "#8A9CC8")]), r=44); rect(c, 130, 392, 260, 20, "#33406E", r=10); rect(c, 420, 440 - 40 * pop, 34, 22, "#33406E", r=8)
    hx = lerp(560, 452, ease(q, -.1, .45)); limb(c, 760, 330, hx + 30, 446, 190, 190, YOU["coat"], 74, flip=1, handc=YOU["skin"], hr=34, cuff=YOU["shirt"])

def liftdoors(c, T, w, h):
    q = T.w("w2", "lift"); rect(c, 0, 0, w, h, lin(0, 0, 0, h, [(0, "#8FA8E0"), (1, "#C9A5C4")])); rect(c, 0, 640, w, 140, "#5B69A6"); rect(c, 90, 130, 340, 512, "#33406E", r=8); rect(c, 110, 150, 300, 492, "#FFE7B8")
    glow(c, 260, 300, 260, WARM, .5); o = ease5(q, .1, .9); 
    if q > .5: walker(c, lerp(-60, 260, ease(q, .4, 2.0)), 640, 1.15, YOU, q * 1.1, stride=1 - ease(q, 1.6, 2.1), hd=dict(mouth=.6))
    for sg in (-1, 1): c.save(); c.clipRect(skia.Rect.MakeXYWH(110, 150, 300, 492)); rect(c, (110 if sg < 0 else 260) + sg * 148 * o, 150, 150, 492, "#A9B6D8"); rect(c, (110 if sg < 0 else 260) + sg * 148 * o + (140 if sg < 0 else 2), 150, 8, 492, "#7E8CC4"); c.restore()
    circ(c, 260, 92, 24, "#33406E"); c.drawPath(path('M', 248, 98, 'L', 260, 80, 'L', 272, 98, close=True), fill(AMBER)); glow(c, 260, 92, 70, AMBER, .7 * o)

def umbrella(c, T, w, h):
    q = T.w("w2", "umbrella"); rn = ease(T.w("w2", "rains"), -.15, .5); rect(c, 0, 0, w, h, lin(0, 0, 0, h, [(0, mix("#9CC3E6", "#4A5A8C", rn)), (1, mix("#FCE3C4", "#8A8FB5", rn))])); rect(c, 0, 640, w, 140, mix("#8FBFA0", "#4A6A7C", rn))
    lk = ease(T.w("w2", "look"), -.2, .4); 
    for i, x in enumerate((78, 452)): walker(c, x, 645, .86, other(20 + i), 0, face=1 if x < 200 else -1, stride=0, hd=dict(look=(.5, -.3 * lk), brow=.6 * lk, hair=("long", "short")[i]))
    o = back(q, .0, .6); cx, cy = 262, 330
    if rn > 0:
        with clip(c, skia.Rect.MakeWH(w, h)): rain(c, T.g, 90, 6, .8 * rn, "#DCEBFA", (-60, 0, w + 120, h), v=950, stop=lambda px: cy - 70 + abs(px - cx) * .35 if abs(px - cx) < 168 else 660)
    line(c, cx + 24, 470, cx + 24, cy - 100, "#33406E", 8); c.drawPath(path('M', cx + 24 - 190 * o, cy - 20 * o, 'C', cx + 24 - 170 * o, cy - 190, cx + 24 + 170 * o, cy - 190, cx + 24 + 190 * o, cy - 20 * o, 'Q', cx + 24 + 95 * o, cy - 60, cx + 24, cy - 22 * o, 'Q', cx + 24 - 95 * o, cy - 60, cx + 24 - 190 * o, cy - 20 * o, close=True), fill(CORAL))
    walker(c, cx, 645, 1.15, YOU, 0, stride=0, arm=(22, -170), hd=dict(mouth=.6 + .2 * rn))

@scene("w3", -.5, 1.0)
def knows_the_joke(c, T):
    sky(c, [(0, "#4A2F52"), (1, "#8A5060")]); glow(c, 960, 300, 1000, AMBER, .35)
    for i in range(13): x = 60 + i * 150; y = 96 + 34 * math.sin(i * 1.3); circ(c, x, y, 10, WARM); glow(c, x, y, 70, AMBER, .6)
    c.drawPath(curve([(60 + i * 150 - 40, 90 + 34 * math.sin(i * 1.3)) for i in range(14)]), stroke("#2A2140", 3))
    q = T.w("w3", "heard"); la = ease(T.w("w3", "lands"), -.2, .5); ghost = bump(q, -1.7, 1.2, .5); real = ease(T.e("w3"), -.35, .25)
    P = [(330, 1), (690, 2), (1300, 4), (1640, 7)]
    for i, (x, sd) in enumerate(P):
        j = math.sin(T.g * 17 + i * 2); pal = other(sd + 30); H_ = dict(hair=("long", "short", "bun", "short")[i])
        if ghost > .01:
            with layer(c, .75 * ghost, tint=CYAN): bust(c, x, 520 - 22 - 9 * abs(j), .72, pal, T.g, mouth=1.6, blink=1, tilt=.1 * (-1) ** i, hands=[(-120, 380), (120, 380)], **H_)
        bust(c, x, 520 - 8 * abs(j) * real, .72, pal, T.g, mouth=lerp(.1, 1.6, real), blink=1 if real > .5 else 0, tilt=.08 * (-1) ** i * real, look=(.6 if x < 960 else -.6, 0), hands=[(-120, 380), (120, 380)], **H_)
    bust(c, 990, 500, .82, YOU, T.g, mouth=.7, look=(.3 * wob(T.g, 3), 0), hands=[(-130 + 20 * wob(T.g * 2, 1), 300), (150, 250 + 30 * wob(T.g * 2, 4))])
    for i in range(3 + 6 * (ghost > .3)):
        u = (T.g * .55 + i / 9) % 1
        if ghost > .3: text(c, "ha", P[i % 4][0] + 60 * math.sin(i * 5), 370 - 190 * u, 40 + 14 * (i % 3), CYAN, .8 * ghost * math.sin(math.pi * u), wght=300)
    rect(c, -300, 830, W + 600, 400, lin(0, 830, 0, H, [(0, "#A9705A"), (.15, "#7A4A48"), (1, "#3A2338")]))
    for i, x in enumerate((210, 520, 860, 1180, 1500, 1780)): rect(c, x, 742, 62, 92, lin(0, 742, 0, 834, [(0, "#FFF3D8", .9), (.22, "#FFF3D8", .9), (.23, "#E8A24A", .9), (1, "#C9772E", .9)]), r=7)

# ------------------------------------------------------------------ goal
def goalnet(c, x, y, w, h):
    for i in range(int(w / 38) + 1): line(c, x + i * 38, y, x + i * 38, y + h, BONE, 1.4, .16)
    for i in range(int(h / 38) + 1): line(c, x, y + i * 38, x + w, y + i * 38, BONE, 1.4, .16)
    for a in ((x, y, x, y + h), (x + w, y, x + w, y + h), (x, y, x + w, y)): line(c, *a, "#FFFFFF", 15)

@scene("w4", -.4, 1.0)
def keeper(c, T):
    sky(c, [(0, "#0F2A3A"), (.7, "#1F4F58"), (1, "#2A6A5E")])
    for sg in (-1, 1): glow(c, 960 + sg * 860, 110, 620, "#E9F6FF", .55); rect(c, 960 + sg * 860 - 60, 90, 120, 40, "#FFFFFF", .9, r=6)
    r = random.Random(5)
    for i in range(190): x = r.uniform(0, W); circ(c, x, 330 + r.uniform(-60, 80) + 5 * math.sin(T.g * 3 + i), 15, mix(r.choice(["#5B69A6", "#8A6BA0", "#A65C6B", "#6F7898"]), "#0F2A3A", .5), .9)
    rect(c, -200, 420, W + 400, 760, lin(0, 420, 0, H, [(0, "#2F7A66"), (1, "#1C4F4A")]))
    for i in range(8): 
        if i % 2: rect(c, -200, 420 + i * 82, W + 400, 82, "#FFFFFF", .03)
    gx, gy, gw, gh = 380, 300, 1160, 520; goalnet(c, gx, gy, gw, gh); w5 = T.b("w5")
    # w4: ghost shows the shot, keeper takes it. w5: lean too early, the shot moves.
    g4 = T.w("w4", "guess"); see = bump(T.w("w4", "half"), -2.4, 1.6, .5); wd = T.w("w4", "wouldnt"); rew = ease5(w5, -.55, .45); save = ease5(wd, -.25, .35) * (1 - rew)   # then the save runs backwards
    tgt, alt = (1400, 390), (520, 440); start = (960, 1010)
    lean = ease5(T.w("w5", "early"), -.7, .2) * (1 - ease(T.w("w5", "learn"), -1.6, -.6)); sw = ease5(T.w("w5", "sees"), -.2, 1.0); again = T.w("w5", "learn"); still = ease(T.w("w5", "still"), -1.2, .2)
    def shot(k, a, b): return lerp(a[0], b[0], k), lerp(a[1], b[1], k) - 90 * math.sin(math.pi * k)
    aim = tgt if w5 < 0 else (lerp(tgt[0], alt[0], sw * (again < 0)), lerp(tgt[1], alt[1], sw * (again < 0)))
    pa = see if w5 < 0 else ease(w5, .45, 1.0)
    p = curve([shot(i / 12, start, aim) for i in range(13)]); c.drawPath(p, stroke(CYAN, 4, .8 * pa, dash=(4, 14, -T.g * 50))); circ(c, *aim, 40, stroke(CYAN, 5, .95 * pa)); glow(c, *aim, 140, CYAN, .5 * pa)
    kx, ky, rot = 960, 822, 0.0; arms = ((-62, -150), (62, -150))
    if save > 0: kx, ky, rot = lerp(960, 1190, save), 822 - 190 * save, .95 * save; arms = ((lerp(-62, -8, save), lerp(-150, -318, save)), (lerp(62, 22, save), lerp(-150, -322, save)))
    if w5 >= 0: rot += .20 * lean; kx += 40 * lean
    KP = dict(YOU, coat="#E8B23C", coat2="#B9822A", leg="#1F2A52")
    with at(c, kx, ky, 1.5, rot): standing_front(c, 0, 0, 1, KP, T.g, arms=arms, look=(.7 * (save + lean), -.2), brow=.3, blink=bump(T.w("w5", "still"), -.3, .5, .2) if w5 > 0 else 0)
    if rew < 1:
        k = ease(wd, -.55, .22) * (1 - rew); bx, by = shot(k, start, (tgt[0] - 26, tgt[1] + 14))
    else: bx, by = start
    if again > 0: glow(c, 960, 600, 520, AMBER, .22 * still)
    circ(c, bx, by, 34 if by > 900 else 30, "#FFFFFF"); [circ(c, bx + 17 * math.cos(q * 1.26 + bx * .02), by + 17 * math.sin(q * 1.26 + bx * .02), 7, "#2A2F50") for q in range(5)]

@scene("w6", -.5, 1.0)
def market(c, T):
    """The line is known a little way ahead, until you lean on it."""
    sky(c, [(0, "#0B1A2E"), (1, "#1D3350")]); 
    for i in range(1, 9): line(c, 0, i * 120, W, i * 120, BONE, 1.4, .05)
    r = np.random.default_rng(23); n = 520; st = np.cumsum(r.normal(0, 1, n)); st = np.convolve(st, np.ones(3) / 3, "same"); f = lambda i: 560 - 15 * st[int(i) % n] - .5 * i
    sp = 60; now = 560 / 9 + T.t * 1.0; spo = T.w("w6", "Until"); 
    base = T.t * 6.5; px = 9.0; X0 = 1050
    def Y(i): return 640 - 16 * (st[int(clamp(i, 0, n - 2))] * (1 - i % 1) + st[int(clamp(i, 0, n - 2)) + 1] * (i % 1)) - 60
    cy = np.mean([Y(base + q) for q in range(60, 160, 8)]); sh = lambda y: y - cy + 540
    past = [(X0 - k * px, sh(Y(base + 120 - k))) for k in range(0, 118)]; fut = [(X0 + k * px, sh(Y(base + 120 + k))) for k in range(0, 78)]
    mv = ease5(spo, .3, 3.4); real = [(x, y - mv * 330 * (k / 77) ** 1.3 - mv * 26 * math.sin(k * .7) * (k / 77)) for k, (x, y) in enumerate(fut)]
    P = poly(past, False); q = poly(past + [(X0 - 117 * px, H), (X0, H)]); c.drawPath(q, lin(0, 200, 0, H, [(0, AMBER, .26), (1, AMBER, 0)])); c.drawPath(P, stroke(AMBER, 5)); 
    c.drawPath(poly(fut, False), stroke(CYAN, 4, .9 * (1 - .55 * mv), dash=(3, 9)))
    if mv > 0: c.drawPath(partial(poly(real, False), ease(spo, .3, 2.6)), stroke(CORAL, 5, .95))
    glow(c, X0, past[0][1], 150, AMBER, .8); circ(c, X0, past[0][1], 12, "#FFFFFF"); line(c, X0, 90, X0, H - 90, BONE, 1.6, .25, dash=(3, 10))
    text(c, "now", X0, 70, 36, BONE, .75)
    for i in range(int(46 * ease(T.w("w6", "rich"), -.8, 2.2))):            # coins, stacked in the corner
        x = 120 + (i % 6) * 74; y = 980 - (i // 6) * 24 - (x % 3) * 4; c.drawOval(skia.Rect.MakeXYWH(x, y, 66, 26), fill("#B9822A")); c.drawOval(skia.Rect.MakeXYWH(x, y - 9, 66, 26), fill("#F4C76A"))

# ------------------------------------------------------------------ the motorway
VX, VY = 960, 470
def road(c, t, v=1.0, wet=.0):
    sky(c, [(0, "#070B1C"), (.42, "#1A1F48"), (.44, "#232655"), (1, "#0B0F24")]); stars(c, t, 130, 61, .55, y1=430)
    hills(c, VY - 26, 16, 62, "#10142F", bottom=VY + 6, freq=2.2)
    c.drawRect(skia.Rect.MakeLTRB(-900, VY, W + 900, H + 900), fill("#0C1129"))
    c.drawPath(poly([(VX, VY), (VX + 1900, H + 260), (VX - 1900, H + 260)]), lin(0, VY, 0, H, [(0, "#20254E"), (.4, "#191E40"), (1, "#12162F")]))
    for lane, wd in ((-1.0, 5), (-.34, 4), (.34, 4), (1.0, 5)):
        for i in range(34):
            z0 = (i * .55 - (t * v * 1.6) % .55) + .32; z1 = z0 + (.22 if abs(lane) < .9 else .56)
            y0, y1 = VY + 210 / z0, VY + 210 / z1; X = lambda z: VX + lane * 780 / z
            if y1 > H + 200: continue
            c.drawPath(poly([(X(z0) - wd / z0, y0), (X(z0) + wd / z0, y0), (X(z1) + wd / z1, y1), (X(z1) - wd / z1, y1)]), fill(BONE, .75 * clamp(1.5 / z0)))
    for sg in (-1, 1):                    # posts at the edge
        for i in range(12):
            z = (i * 1.1 - (t * v * 1.6) % 1.1) + .34; y = VY + 210 / z; x = VX + sg * 1010 / z; rect(c, x - 4 / z, y - 60 / z, 8 / z, 60 / z, "#4A5590", clamp(1.6 / z)); circ(c, x, y - 52 / z, 4.5 / z, EMBER if sg < 0 else BONE, clamp(1.4 / z))

def lorry(c, x, y, s, a=1.0):
    """on its side, across the lanes"""
    with at(c, x, y, s):
        rect(c, -520, -210, 760, 210, "#C9CFE6", a, r=8); rect(c, -520, -210, 760, 60, "#FFFFFF", .35 * a, r=8)
        for i in range(8): line(c, -470 + i * 92, -200, -470 + i * 92, -10, INK, 3, .25 * a)
        rect(c, 262, -190, 190, 190, "#A65C6B", a, r=26); rect(c, 390, -168, 46, 110, "#2A3568", a, r=10)
        for wx in (-430, -330, 120, 340): circ(c, wx, -226, 34, "#1B2142", a); circ(c, wx, -226, 14, "#7E8CC4", a)

def brakelights(c, t, a, z=1.0):
    for i, (x, w) in enumerate(((-250, 1.0), (-40, .8), (150, 1.1), (330, .9), (-420, .8))):
        X, Y = VX + x * z, VY + (74 + (i % 3) * 13) * z
        for sg in (-1, 1): circ(c, X + sg * 26 * w * z, Y, 7 * z, "#FF7A6B", a); glow(c, X + sg * 26 * w * z, Y, 80 * z, "#FF4B3E", .9 * a * (.75 + .25 * math.sin(t * 9 + i)))

def dash_(c, t, sp=70, k=1.0):
    c.drawPath(path('M', -200, H + 60, 'L', -200, 960, 'C', 300, 860, 620, 838, 960, 838, 'C', 1300, 838, 1620, 860, W + 200, 960, 'L', W + 200, H + 60, close=True), lin(0, 830, 0, H, [(0, "#1A1F40"), (1, "#0A0D1E")]))
    c.drawPath(path('M', -200, 960, 'C', 300, 860, 620, 838, 960, 838, 'C', 1300, 838, 1620, 860, W + 200, 960), stroke("#4A5590", 3, .6))
    x, y = 700, 980; c.drawArc(skia.Rect.MakeLTRB(x - 92, y - 92, x + 92, y + 92), 150, 240, False, stroke("#4A5590", 5)); a = math.radians(150 + 240 * sp / 120); line(c, x, y, x + 78 * math.cos(a), y + 78 * math.sin(a), CORAL, 6); text(c, f"{sp:.0f}", x, y + 62, 38, BONE, .9); glow(c, x, y, 190, "#7FA6F0", .2)

@scene("w7", -.6, 1.6, "dip")
def motorway(c, T):
    sh = 1.2 * wob(T.g * 9, 1); c.save(); c.translate(sh, sh * .6)
    road(c, T.t); q = T.w("w8", "over"); a = ease(q, .4, 2.6); bl = ease(T.w("w8", "brake"), -.3, .5); lo = ease(T.w("w8", "lorry"), -.4, .7)
    for sg in (-1, 1): beam(c, VX + sg * 330, 900, 30, VX + sg * 60, 540, 240, "#E9F0FF", .32)
    pul = .8 + .2 * math.sin(T.g * 2.1)
    if a > 0:
        with layer(c, .92 * pul):
            with layer(c, 1, tint=CYAN):
                for i in range(12): u = (T.g * .16 + i / 12) % 1; circ(c, VX - 160 + i * 34 + 50 * math.sin(i * 7 + T.g * .4), VY + 30 - 230 * u, 40 + 90 * u, "#8D93B5", .26 * (1 - u) * a)
                lorry(c, VX + 20, VY + 112, .60, lo)
        brakelights(c, T.g, bl * .95 * pul)
    dash_(c, T.g); c.restore()

@scene("w9", -.4, 1.1)
def distance(c, T):
    """939 metres, and 63."""
    sky(c, [(0, "#0B1022"), (1, "#1D2150")]); x0, x1 = 150, 1770; y = 560; L = x1 - x0
    rect(c, -200, y - 78, W + 400, 156, "#1F2450"); 
    for sy in (-78, 74): rect(c, -200, y + sy, W + 400, 4, BONE, .6)
    for i in range(40): rect(c, i * 56 - ((T.g * 30) % 56), y - 26, 28, 4, BONE, .45); rect(c, i * 56 - ((T.g * 30) % 56), y + 24, 28, 4, BONE, .45)
    k = ease5(T.b("w9"), .4, 4.2); two = ease5(T.w("w9", "most"), -.1, .8)
    c.drawRect(skia.Rect.MakeXYWH(x0, y - 74, L * k, 148), lin(x0, 0, x1, 0, [(0, CYAN, .08), (1, CYAN, .30)]))
    line(c, x0, y - 130, x0 + L * k, y - 130, CYAN, 4, .9)
    for i in range(31):
        if i / 30 <= k: line(c, x0 + L * i / 30, y - 144, x0 + L * i / 30, y - 116, CYAN, 3, .9)
    text(c, "30 seconds", x0 + L / 2, y - 190, 62, CYAN, ease(k, .5, .9), wght=200); text(c, "939 metres", x0 + L / 2, y + 190, 62, BONE, ease(T.w("w9", "kilometre"), -.3, .5), wght=200)
    w2 = L * 2 / 30; xr = x0 + L
    if two > 0: rect(c, xr - w2 * two, y - 74, w2 * two, 148, CORAL, .75); line(c, xr - w2, y + 100, xr, y + 100, CORAL, 5, two); text(c, "2 seconds", xr, y + 190, 50, CORAL, two, align="r")
    def car(x, yy, k_, s=1.0):
        rect(c, x - 34 * s, yy - 16 * s, 68 * s, 32 * s, k_, r=11 * s); rect(c, x - 14 * s, yy - 12 * s, 30 * s, 24 * s, "#1B2142", r=6 * s)
        for q in (-1, 1): beam(c, x + 34 * s, yy + q * 9 * s, 3, x + 150 * s, yy + q * 16 * s, 26 * s, "#FFF1CC", .6)
    car(x0 + 14, y + 50, AMBER, 1.15); rect(c, xr - 4, y - 68, 26, 136, "#C9CFE6", r=4); rect(c, xr - 4, y + 34, 26, 34, "#A65C6B", r=6)

def carside(c, x, y, s, k, t, brake=0.0, haz=0.0, head_=None, flip=1):
    """side view, facing right"""
    with at(c, x, y, s * flip, 0, s):
        beam(c, 150, -58, 6, 560, -20, 110, "#FFF1CC", .5)
        c.drawPath(path('M', -168, -26, 'C', -174, -78, -150, -92, -106, -96, 'C', -76, -140, -40, -150, 16, -150, 'C', 62, -150, 84, -128, 106, -98, 'C', 146, -94, 168, -80, 166, -26, close=True), lin(0, -150, 0, -20, [(0, mix(k, "#FFFFFF", .14)), (1, mix(k, INK, .35))]))
        win = path('M', -88, -98, 'C', -62, -132, -40, -138, -6, -138, 'L', 14, -138, 'C', 52, -138, 66, -122, 84, -98, close=True); c.drawPath(win, fill("#1A2148")); 
        if head_: 
            with clip(c, win): glow(c, 10, -96, 90, WARM, .25); head(c, 4, -100, 23, head_, "side", eyes=False); rect(c, -24, -80, 56, 40, head_["coat"], r=10)
        line(c, -8, -140, -8, -96, mix(k, INK, .3), 6)
        for wx in (-104, 102): circ(c, wx, -26, 32, "#0B1022"); circ(c, wx, -26, 15, "#7E8CC4"); 
        rect(c, -170, -70, 14, 20, "#FF7A6B", r=4); glow(c, -166, -60, 120, "#FF4B3E", .85 * brake); 
        if haz > 0:
            for hx in (-164, 158): glow(c, hx, -60, 210, EMBER, haz); circ(c, hx, -60, 9, WARM, haz)

@scene("w10", -.5, 1.1)
def shoulder(c, T):
    u = T.t; w11 = T.b("w11"); pan = ease5(w11, -.4, 4.2) * (1 - ease5(T.w("w11", "except"), -.7, 1.8)); zz = 1 + .75 * ease5(T.w("w11", "except"), -.7, 2.4)
    c.save(); cx = 960 + 1500 * pan; cx = lerp(cx, 760, ease5(T.w("w11", "except"), -.7, 1.8)); cy = lerp(540, 706, clamp((zz - 1) / .75)); 
    c.drawRect(skia.Rect.MakeWH(W, H), lin(0, 0, 0, H, [(0, "#070B1C"), (.6, "#1D2150"), (1, "#2B2A5E")])); stars(c, T.g, 150, 63, .7, y1=560)
    camera(c, cx, cy, zz); hills(c, 640, 40, 64, "#141839", bottom=1300, x0=-300, x1=4200, freq=1.2); hills(c, 716, 20, 65, "#0F1330", bottom=1300, x0=-300, x1=4200, freq=1.6)
    rect(c, -400, 748, 5000, 600, "#1B2046"); rect(c, -400, 838, 5000, 5, BONE, .45)
    for i in range(46): rect(c, -300 + i * 110, 968, 56, 7, BONE, .5)
    # the lorry, a kilometre on
    lx = 2900; lorry(c, lx, 960, 1.0); glow(c, lx, 860, 420, "#7E8CC4", .12)
    for i in range(3): rect(c, lx - 800 - i * 130, 868, 18, 40, CORAL, r=4); rect(c, lx - 800 - i * 130, 880, 18, 9, BONE)
    # other cars arrive and slow
    for i, (dl, lane, k) in enumerate(((3.2, 0, "#6E7FC0"), (5.0, 1, "#A65C6B"), (6.6, 0, "#4D8E98"), (8.4, 1, "#8D93B5"), (10.0, 0, "#8A6BA0"))):
        q = u - dl; stop = 1990 - i * 205 + (i % 2) * 90; stop += 330 * ease5(w11, 0, 6)
        if q > 0: X = lerp(-700, stop, eout(q / 4.6)); carside(c, X, 948 + lane * 104, .92 + lane * .12, k, T.g, brake=ease(q, .5, 1.2) * (1 - .3 * ease(q, 4.5, 6)))
    pull = ease5(u, -.6, 2.6); hz = ease(u, 1.4, 1.8) * (1.0 if math.sin(T.g * 5.2) > 0 else .06)
    carside(c, lerp(-120, 760, pull), lerp(948, 806, ease5(u, .4, 2.6)), .9, YOU["coat"], T.g, brake=1 - ease(u, 2.4, 3), haz=hz, head_=YOU)
    c.restore(); q = T.w("w11", "except"); inn = ease(q, 1.0, 2.6)
    if inn > .01:                       # inside: two hands on a wheel, not quite still
        with layer(c, inn):
            sky(c, [(0, "#0B1028"), (1, "#1D2150")]); hh = .5 + .5 * (math.sin(T.g * 5.2) > 0); glow(c, 960, 260, 1100, EMBER, .05 + .20 * hh)
            tr = lambda s: 4.2 * math.sin(T.g * 31 + s) + 3 * math.sin(T.g * 47 + s * 2); wx, wy, R = 960, 900, 470
            c.drawCircle(wx, wy, R, stroke("#05070F", 74)); c.drawCircle(wx, wy, R, stroke("#33406E", 58)); c.drawCircle(wx - 6, wy - 8, R + 14, stroke("#7E8CC4", 5, .5)); line(c, wx - R, wy, wx + R, wy, "#232A55", 60); circ(c, wx, wy, 130, "#2C3566")
            for sg in (-1, 1):
                an = -math.pi / 2 + sg * .82; hx, hy = wx + R * math.cos(an) + tr(sg), wy + R * math.sin(an) + tr(sg + 4) * .7
                c.drawLine(hx + sg * 420, hy + 560, hx + sg * 40, hy + 66, stroke(YOU["coat"] if sg < 0 else YOU["coat2"], 170)); c.drawLine(hx + sg * 92, hy + 92, hx + sg * 40, hy + 40, stroke(YOU["shirt"], 128, cap=False))
                for f in range(4):
                    fa = an + sg * (.16 - f * .105); fx, fy = wx + (R + 4) * math.cos(fa) + tr(sg + f * .2), wy + (R + 4) * math.sin(fa) + tr(sg + f * .2); nx, ny = math.cos(fa), math.sin(fa); line(c, fx + nx * 40, fy + ny * 40, fx - nx * 30, fy - ny * 30, mix(YOU["skin"], INK, .04 * f), 46)
                line(c, hx - sg * 60, hy + 44, hx - sg * 6, hy + 50, YOU["skin"], 46)
            wash(c, EMBER, .05 * hh)

# ------------------------------------------------------------------ how far it reaches
@scene("l1", -1.3, 1.7, "dip")
def invincible(c, T):
    sky(c, [(0, "#1B2350"), (.7, "#54477F"), (1, "#8A6BA0")]); glow(c, 960, 640, 900, AMBER, .22); hills(c, 860, 14, 95, "#2A2A5C"); q = T.t; y = 880
    side = ease5(T.b("l2"), 2.0, 2.8); x = 960 + 190 * side
    # an old tree, and a branch with somewhere to be
    rect(c, 560, 250, 84, 640, "#2A2140", r=30); 
    for (dx, dy, w) in ((-260, -40, 40), (250, -140, 44), (120, -240, 34)): line(c, 602, 420, 602 + dx, 420 + dy, "#2A2140", w)
    for i in range(18): circ(c, 400 + (i * 67 % 470), 190 + (i * 41 % 180), 84 + (i * 13 % 40), mix("#3A5E72", "#5F5088", (i % 5) / 6), .95)
    fq = T.b("l2") - 3.6; fall = 470 * max(0, fq) ** 2 * 2; fy = min(300 + fall, 850); gh = bump(T.b("l2"), .3, 3.6, .5)
    def branch(yy, a): 
        with at(c, 960, yy, 1, -.12 + .0 * fq): line(c, -170, 0, 160, 10, "#3A2A44", 36, a); line(c, 40, 6, 100, -60, "#3A2A44", 20, a); [circ(c, -150 + i * 60, -14 + 20 * (i % 2), 40, "#3F6A78", a) for i in range(6)]
    if gh > 0:
        with layer(c, .8 * gh, tint=CYAN): branch(300 + 540 * ((T.g * .8) % 1) ** 2, 1); walker(c, 960, y, 1.15, YOU, 0, stride=0)
    branch(fy, 1)
    walker(c, x, y, 1.15, YOU, side * 1.1, stride=math.sin(math.pi * side), hd=dict(mouth=.35, look=(0, -.5 * (1 - side))))
    ring(c, x, y - 170, 250, 30, AMBER, .75 * ease(q, .6, 2.0), gl=.10)
    if fy >= 850 and fq < 2: [circ(c, 960 + (i - 8) * 24 * (1 + fq), 866 - 40 * math.sin(math.pi * clamp(fq * 1.4)) * ((i * 37 % 10) / 10), 10, "#8A6BA0", .5 * (1 - clamp(fq))) for i in range(17)]

@scene("l3", -.3, 1.2)
def corridor(c, T):
    """Every danger is a corridor. The doors are the ways out of it."""
    q5 = T.b("l5"); tone = [("#2A3268", "#574A80"), ("#1F3A5A", "#4A7A92"), ("#3A2A4E", "#7A4A68")]
    air, clot = ease(T.w("l5", "aeroplane"), -.9, .3), ease(T.w("l5", "clot"), -1.0, .3)
    A = mix(mix(tone[0][0], tone[1][0], air), tone[2][0], clot); B = mix(mix(tone[0][1], tone[1][1], air), tone[2][1], clot)
    sky(c, [(0, INK), (1, INK)]); vx, vy = 960, 470; walk = T.t * .16; f = lambda z: (vx, vy, 1 / z)
    def P(x, y, z): return vx + x / z, vy + y / z
    X, Y0, Y1 = 700, -520, 420; far = 7.5
    for s1, s2, k0, k1 in (((-X, Y0), (X, Y0), mix(A, INK, .5), INK), ((-X, Y1), (X, Y1), B, mix(A, INK, .3))): c.drawPath(poly([P(*s1, .3), P(*s2, .3), P(*s2, far), P(*s1, far)]), lin(0, P(0, s1[1], .3)[1], 0, P(0, s1[1], far)[1], [(0, k1), (1, k0)]))
    for sg in (-1, 1): c.drawPath(poly([P(sg * X, Y0, .3), P(sg * X, Y1, .3), P(sg * X, Y1, far), P(sg * X, Y0, far)]), lin(P(sg * X, 0, .5)[0], 0, vx, 0, [(0, mix(A, INK, .25)), (1, B)]))
    ex = P(-X, Y0, far); ew = P(X, Y1, far); end = mix(CORAL, "#2A0E1C", .35); rect(c, ex[0], ex[1], ew[0] - ex[0], ew[1] - ex[1], end); glow(c, vx, vy, 260, CORAL, .35 + .1 * math.sin(T.g * 2))
    sweep = T.w("l4", "close"); brk = T.w("l5", "closes"); gate = T.w("l5", "gate"); aft = T.w("l5", "sound")
    order = []
    for i in range(6, -1, -1):
        for sg in (-1, 1):
            z0 = .85 + i * .92 + (.4 if sg > 0 else 0); z1 = z0 + .42
            if z1 > far: continue
            # when does this door shut?
            if q5 < 0: sh = ease(sweep, -1.6 + i * .34, -1.2 + i * .34)
            elif air <= 0: sh = 0 if i == 6 or (i == 5 and sg > 0) else 1; sh = max(sh, ease(brk, 0, .4)) if i < 6 and sg > 0 else sh; sh = sh if q5 > .5 else lerp(1, sh, ease(q5, 0, .5))
            else: sh = 1
            o = 1 - sh; lit = o
            hd = -330; pts = [P(sg * X, hd, z0), P(sg * X, Y1, z0), P(sg * X, Y1, z1), P(sg * X, hd, z1)]
            c.drawPath(poly(pts), fill(mix(mix(A, INK, .55), "#FFE9BE", lit)))
            if lit > .02:
                m = P(sg * X, 80, (z0 + z1) / 2); glow(c, *m, 300 / z0, WARM, .55 * lit); c.drawPath(poly([P(sg * X, Y1, z0), P(sg * X, Y1, z1), P(sg * X * .25, Y1, z1 + .1), P(sg * X * .25, Y1, z0 + .1)]), fill(WARM, .22 * lit, ADD))
            if sh > .02:       # the leaf
                za = lerp(z0, z1, 1 - sh) ; pd = [P(sg * X, hd, za), P(sg * X, Y1, za), P(sg * X, Y1, z1), P(sg * X, hd, z1)]; c.drawPath(poly(pd), fill(mix(B, INK, .38))); c.drawPath(poly(pd), stroke(mix(B, INK, .1), 3)); kx = P(sg * X, 70, lerp(za, z1, .18)); circ(c, *kx, 9 / z0, "#C9A05F")
    zf = 1.55; fx, fy = P(-330, Y1, zf); standing_back(c, fx, fy + 4, 1.72, YOU, T.g, arms=((-46 + 9 * math.sin(T.g * 3.2), -110), (46 + 9 * math.sin(T.g * 3.2), -110)))
    lab = lambda s, a: text(c, s, 960, 1010, 46, BONE, a, wght=300)
    lab("a falling branch", ease(q5, .1, .8) * (1 - air)); lab("an aeroplane", air * (1 - clot)); lab("something small, in the blood", clot * 1.0)

@scene("l6", -.6, 1.3)
def only_watch(c, T):
    """The window at the end of the corridor."""
    sky(c, [(0, "#0E0B1C"), (1, "#241A36")]); z = lerp(1, 1.1, ease5(T.t, 0, 8)); c.save(); camera(c, 960, 540, z)
    x, y, w, h = 610, 170, 700, 560; glow(c, 960, 450, 800, CYAN, .22); rect(c, x - 16, y - 16, w + 32, h + 32, "#0B0A18", r=4); rect(c, x, y, w, h, lin(0, y, 0, y + h, [(0, "#17405A"), (1, "#4DA3AE")]))
    with clip(c, skia.Rect.MakeXYWH(x, y, w, h)):     # what is coming, seen through frosted light
        for i in range(9): u = (T.g * .05 + i / 9) % 1; circ(c, x + (i * 83) % w, y + h - u * h, 60 + 40 * math.sin(i), CYAN, .07)
        u = ease(T.t, 0, 7); 
        with layer(c, 1, tint=CYAN): walker(c, 960, y + h - 26 + 60 * u, 1.35, OLD, 0, stride=0) if False else None
        for i in range(26): rr = 30 + i * 22; c.drawCircle(960, 450, rr + (T.g * 12) % 22, stroke(BONE, 1.6, .22 * (1 - i / 26)))
    window_bars(c, x, y, w, h, frame="#0B0A18"); rect(c, -300, 900, W + 600, 400, "#0A0814"); c.drawPath(poly([(x + 40, 900), (x + w - 40, 900), (x + w + 200, 1200), (x - 200, 1200)]), lin(0, 900, 0, 1100, [(0, CYAN, .16), (1, CYAN, 0)]))
    standing_back(c, 960, 985, 1.75, {k: mix(v, "#0A0814", .45) for k, v in YOU.items()}, T.g); c.restore()

# ------------------------------------------------------------------ people who were given it
@scene("l7", -.5, 1.3)
def warning(c, T):
    """The fast wave, the slow wave, and the signal that outruns them both."""
    sky(c, [(0, "#0E2A44"), (1, "#123A55")])
    q = T.w("l8", "begins") + .2; coast = [(980, -60), (900, 120), (960, 250), (860, 380), (900, 520), (800, 640), (850, 790), (760, 930), (780, 1160)]
    land = curve(coast); land.lineTo(-80, 1160); land.lineTo(-80, -60); land.close(); ex, ey = 1500, 520
    for i in range(1, 7): c.drawPath(curve([(x + i * 60 + 6 * math.sin(T.g * .8 + i + y * .01), y) for x, y in coast]), stroke("#7FB2D8", 2, .16 * (1 - i / 8)))
    c.drawPath(land, lin(0, 0, 900, 0, [(0, "#2C3A66"), (1, "#4A6A7C")])); c.drawPath(land, stroke("#9BC4C8", 4, .5))
    for hx, hy, s in ((300, 260, 1.2), (200, 640, .9), (460, 860, 1.0)): c.drawPath(path('M', hx - 110 * s, hy + 60 * s, 'L', hx, hy - 80 * s, 'L', hx + 120 * s, hy + 60 * s, close=True), fill("#22305A")); c.drawPath(path('M', hx - 30 * s, hy - 40 * s, 'L', hx, hy - 80 * s, 'L', hx + 33 * s, hy - 40 * s, 'L', hx + 6 * s, hy - 28 * s, close=True), fill(BONE, .75))
    if q > 0:
        for i in range(3): rP = q * 210 - i * 46; rS = q * 104 - i * 34; \
            [c.drawCircle(ex, ey, r_, stroke(k_, w_, a_ * (1 - i * .3) * (1 - ease(q, 9, 12) * (0 if k_ == CORAL else 1)))) for r_, k_, w_, a_ in ((rP, BONE, 2.6, .5), (rS, CORAL, 9, .85)) if r_ > 6]
        glow(c, ex, ey, 260, CORAL, .55); c.drawPath(path('M', ex - 26, ey - 40, 'L', ex + 10, ey - 8, 'L', ex - 8, ey + 10, 'L', ex + 24, ey + 44), stroke(CORAL, 9))
    sens = [(930, 330), (872, 470), (846, 600), (838, 730)]
    for i, (x, y) in enumerate(sens):
        hit = ease(q * 210 - math.hypot(ex - x, ey - y), 0, 60); circ(c, x, y, 11, mix("#7E8CC4", AMBER, hit)); glow(c, x, y, 90, AMBER, .8 * hit)
        if hit > 0:            # radio: effectively instant
            for j, (cx, cy) in enumerate(((560, 470), (520, 610), (380, 420))):
                if (i + j) % 2 == 0: c.drawPath(partial(path('M', x, y, 'Q', (x + cx) / 2, min(y, cy) - 90, cx, cy), ease(hit * 1.0 + (q - 2.9) * .9, 1.0, 1.7) if q > 2.5 else 0), stroke(AMBER, 3, .7, dash=(5, 9, -T.g * 60)))
    ph = T.w("l8", "phone"); r = random.Random(4)
    for i in range(150):
        an, d = r.random() * 6.28, abs(r.gauss(0, 95)); x, y = 480 + math.cos(an) * d * 1.3, 500 + math.sin(an) * d; on = ease(ph, r.random() * .7, .2 + r.random() * .9); rect(c, x - 6, y - 9, 12, 18, mix("#5B69A6", WARM, on), .9, r=3)
        if on > .1 and i % 3 == 0: glow(c, x, y, 46, AMBER, .6 * on)
    s = T.w("l8", "seconds"); 
    if s > -.6: ring(c, 480, 500, 260, lit=30 - 30 * prog(s, 0, 9), color=AMBER, a=.9 * ease(s, -.6, .4))
    text(c, "first tremor", ex, ey - 250, 34, BONE, .7 * bump(q, .8, 5.0, .6)); text(c, "the shaking", ex, ey + 130, 34, CORAL, .95 * ease(q, 2.4, 3.2))

@scene("l9", -.4, 1.2)
def stood_still(c, T):
    """A crossing full of people, lit from below, not moving."""
    sky(c, [(0, "#1A1D46"), (1, "#4A3F72")]); city(c, T.g, -20, 60, W + 80, 640, seed=17, a=.9); wash(c, "#1A1D46", .35); rect(c, -200, 700, W + 400, 600, lin(0, 700, 0, H, [(0, "#2B2A5E"), (1, "#14173A")]))
    for i in range(9): c.drawPath(poly([(200 + i * 190, 760), (290 + i * 190, 760), (240 + i * 230 - 160, 1100), (100 + i * 230 - 160, 1100)]), fill(BONE, .08))
    r = random.Random(6); P = sorted([(r.uniform(60, W - 60), r.uniform(745, 1030), i) for i in range(34)], key=lambda p: p[1]); mv = 1 - ease(T.t, .2, 1.5)
    kn = ease(T.b("l10"), .5, 2.0)
    for x, y, i in P:
        s = lerp(.62, 1.25, (y - 745) / 285); f = 1 if i % 2 else -1; pal = other(i + 40)
        if abs(x - 960) < 120 and y > 900: continue
        walker(c, x - f * 60 * mv, y, s, pal, T.g * .9 * mv + i, face=f, stride=.8 * mv, arm=(30, -186), hd=dict(hair=("short", "long", "bun")[i % 3], look=(.4, .7), eyes=True)); glow(c, x - f * 60 * mv + f * 34 * s, y - 196 * s, 110 * s, WARM, .7); rect(c, x - f * 60 * mv + f * 34 * s - 5 * s, y - 206 * s, 10 * s, 18 * s, "#FFF1CC", r=2)
    glow(c, 960, 570, 260, "#7E78B8", .75); standing_front(c, 960, 985, 1.55, YOU, T.g, arms=((-13, -142), (13, -142)), look=(0, .55 - .75 * kn), brow=.7, blink=bump(T.w("l9", "Mentally") if True else 0, 0, .9, .3)); rect(c, 943, 742, 34, 46, "#0B1022", r=5); rect(c, 946, 745, 28, 40, "#FFE9C0", r=3); glow(c, 960, 752, 150, WARM, .32)
    sk = ease(T.b("l10"), 3.4, 5.4); 
    if sk > 0: wash(c, "#1A1D46", .0)

# ------------------------------------------------------------------ carrying it
@scene("l11", -.5, 1.2)
def carrying(c, T):
    """You have to hold each picture for thirty seconds. They keep arriving."""
    sky(c, [(0, "#232A5C"), (1, "#5F4E88")]); hills(c, 900, 12, 97, "#242452"); u = T.t; n = min(24, 1 + u * 1.75); lean_ = .02 * math.sin(T.g * 1.7) * n / 8
    bx, by = 960, 905; standing_front(c, bx, by, 1.5, YOU, T.g, arms=((-70, -150), (70, -150)), brow=.4 + n / 30, look=(.3 * wob(T.g, 2), -.8), mouth=-n / 40)
    thumbs = [("#8FA8E0", "#F2D3C0"), ("#4D8E98", "#C9E0D8"), ("#C98BA6", "#FFE4B8"), ("#5B69A6", "#C9A5B4"), ("#D98E6A", "#FFE9BE")]
    drop = ease(T.e("l11"), -.4, .7)
    for i in range(int(n) + 1):
        k = eout(n - i, 0, .7) if i == int(n) else 1; x = bx + lean_ * i * 60 + 7 * math.sin(i * 2.1); y = by - 218 - i * 27 - (1 - k) * 420; x += (1 - k) * 700; rot = .05 * math.sin(i * 3.7) + lean_ * .4
        fallk = clamp(drop * 1.6 - (24 - i) * .02) if i > 6 else 0; y += 900 * fallk ** 2; x += (i % 2 * 2 - 1) * 240 * fallk; rot += (i % 2 * 2 - 1) * 1.4 * fallk
        with at(c, x, y, 1, rot): a, b = thumbs[i % 5]; rect(c, -128, -13, 256, 26, "#F3EBDD", r=4); rect(c, -120, -8, 240, 16, lin(-120, 0, 120, 0, [(0, mix(a, CYAN, .3)), (1, mix(b, CYAN, .3))]), r=2)

@scene("l12", -.5, 1.1)
def letters(c, T):
    """Peterson and Peterson, 1959."""
    sky(c, [(0, "#2E2A44"), (1, "#5C4A58")]); glow(c, 960, 420, 900, WARM, .22); q = T.w("l12", "letters"); cd = T.w("l12", "counting"); gone = T.w("l12", "eighteen")
    rect(c, 480, 210, 960, 470, INK, .3, r=22); rect(c, 470, 196, 960, 470, lin(0, 196, 0, 666, [(0, "#F6F0E4"), (1, "#E5D9C6")]), r=20)
    for i, ch in enumerate("KTB"):
        a = ease(q, -.3 + i * .22, .1 + i * .22) * (1 - ease(gone, .2 + i * .7, 2.6 + i * .7)); d = 1 - ease(cd, 0, 6) * .25
        text(c, ch, 690 + i * 260, 510, 250, "#2A2140", a * d, wght=300)
        if a > 0 and gone > 0:
            for j in range(16): z = (j * 61 % 100) / 100; circ(c, 690 + i * 260 + (z - .5) * 170, 420 + (j * 37 % 170) - 90 * ease(gone, .2 + i * .7, 3.2 + i * .7) * (1 + z), 4.5, "#8D7A8E", .8 * math.sin(math.pi * ease(gone, .2 + i * .7, 3.4 + i * .7)))
    if cd > -.4:
        for j in range(9):
            t0 = -.3 + j * .72; al = bump(cd, t0, t0 + 1.0, .3)
            if al > 0: text(c, str(506 - 3 * j), 960, 830 - 26 * prog(cd, t0, t0 + 1.0), 92, BONE, .85 * al, wght=200)
    ring(c, 960, 930, 74, lit=30 - 18 * prog(cd, -.3, max(3.0, cd - gone + .4)), color=AMBER, a=.8 * ease(q, .4, 1.2)); 

@scene("l13", -.4, 1.1)
def forgotten(c, T):
    """The future arrives. Nobody recognises it."""
    sky(c, [(0, "#6C7FC0"), (.6, "#A99BC4"), (1, "#C9A5B4")]); wash(c, INDIGO, .35); rect(c, -200, 780, W + 400, 500, "#33406E"); rect(c, -200, 760, W + 400, 26, "#EFE3DE")
    r = ease(T.w("l13", "turn"), -.2, .2); px, py = 1330, 440; ripples(c, px, py, T.g, AMBER, .9 * r, 3, 110, 380, 1.1, 7); wallphone(c, px, py, 1.3, lift=9 * r * abs(math.sin(T.g * 24)), t=T.g if r else 0)
    f = T.w("l13", "forgotten"); bust(c, 680, 520, 1.0, YOU, T.g, look=(.9 * r, -.1), brow=.8 * r, mouth=-.1, tilt=.06 * r, hands=[(-120, 420), (120, 420)], blink=bump(f, 0, .3, .1))
    for i in range(3): text(c, "?", 640 + i * 60, 220 - 30 * i, 70 + 16 * i, CYAN, 0)
    with at(c, 320, 330, 1, -.06): rect(c, -110, -140, 220, 280, "#F3EBDD", .9, r=6); rect(c, -92, -120, 184, 190, "#B9C4D8", 1, r=3)
