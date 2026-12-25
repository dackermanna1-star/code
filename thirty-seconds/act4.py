"""The relay. The slow cost. The table, and the room."""
from engine import *
from act1 import city

# ------------------------------------------------------------------ the relay
@scene("r1", -1.5, 1.8, "dip")
def night(c, T):
    """A window, at night, with someone in it who has a window."""
    z = 1 + .10 * ease5(T.t, 0, 9); q = T.b("r2"); dive = ease5(T.w("r2", "ahead") if True else 0, -1.5, 2.6); zz = z * (1 + 1.55 * dive)
    c.save(); camera(c, lerp(960, 1010, dive), lerp(540, 505, dive), zz); see = ease(q, -.6, 1.6)
    def room(c, depth, tint):
        sky(c, [(0, "#0C1230"), (1, "#1B1F4C")]); rect(c, -400, 860, W + 800, 500, "#0A0E24"); x, y, w, h = 560, 120, 900, 660
        glow(c, 1010, 450, 900, "#4A5AA0", .25); rect(c, x - 16, y - 16, w + 32, h + 32, "#070A1C", r=4); rect(c, x, y, w, h, lin(0, y, 0, y + h, [(0, "#1A2560"), (1, "#4A4378")]))
        with clip(c, skia.Rect.MakeXYWH(x, y, w, h)):
            if depth == 0: stars(c, T.g, 80, 44, .7, y1=y + 330, x0=x, x1=x + w); moon_(c, 1300, 230, 44); city(c, T.g, x, y, w, h, 19)
            if depth < 4:
                a = see * .8 if depth == 0 else 1
                if a > .01:
                    with layer(c, a, tint=CYAN if depth == 0 else None):
                        c.save(); c.translate(x, y); c.scale(w / W, w / W); c.translate(0, (h / (w / W) - H) / 2); room(c, depth + 1, None); c.restore()
        window_bars(c, x, y, w, h, frame="#070A1C", bars=(0, 0))
        # bed end and lamp
        rect(c, -80, 760, 420, 400, "#33386E", r=40); rect(c, -80, 720, 400, 90, "#C9CFE6", r=40); glow(c, 1700, 560, 420, AMBER, .3); line(c, 1700, 860, 1700, 600, "#070A1C", 9); c.drawPath(path('M', 1630, 610, 'L', 1662, 510, 'L', 1738, 510, 'L', 1770, 610, close=True), fill("#FFD9A3"))
        standing_back(c, 1010, 1080, 1.95, YOU, T.g + depth)
    room(c, 0, None); c.restore()

def moon_(c, x, y, r): glow(c, x, y, r * 3, "#DCE0F5", .4); circ(c, x, y, r, "#EDEAF2")

CARD = (-162, 150, 324, 200)      # the card, in bust-local units
@scene("r3", -.5, 1.4)
def cards(c, T):
    """You, holding a card, on which is you, holding a card."""
    sky(c, [(0, "#10173A"), (1, "#2B2A5E")]); q = T.w("r3", "whatever"); r4 = T.b("r4")
    s0 = 1.35; ratio = (CARD[2] / W) * s0      # each level is this much smaller
    L = max(0, 0.0 + .55 * ease5(q, .6, 5.5) * 1.6) + 3.4 * ease(r4, -.4, 3.4) + max(0, r4 - 3.4) * .9; lv = math.floor(L); f = L - lv
    fxx, fyy = 960 + (CARD[0] + CARD[2] / 2) * s0, 330 + (CARD[1] + CARD[3] / 2) * s0
    z = ratio ** (-f)
    # fixed point of the self-similar zoom
    cx, cy = 960, 540; kx = (fxx - ratio * cx) ; fx = kx / (1 - ratio); ky = fyy - ratio * cy; fy = ky / (1 - ratio)
    c.save(); c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy)
    show = ease(q, -.8, 1.0)
    def lev(d):
        tone = (lv + d) % 5; bg = [("#1B2350", "#4A4378"), ("#174A5C", "#3F8792"), ("#1F3F66", "#5C7FB0"), ("#24306A", "#6E6AA8"), ("#1A3F55", "#4D8E98")][tone]
        c.drawRect(skia.Rect.MakeWH(W, H), lin(0, 0, 0, H, [(0, bg[0]), (1, bg[1])]))
        x, y = 960, 330; pal = YOU if (lv + d) == 0 else ghosted(YOU, CYAN, .34)
        with at(c, x, y, s0): 
            bust(c, 0, 0, 1, pal, T.g + d * .3, look=(0, .5), brow=.2, hands=None)
            cxx, cyy, cw, ch = CARD; rect(c, cxx - 9 + 5, cyy - 9 + 10, cw + 18, ch + 18, INK, .3, r=8); rect(c, cxx - 9, cyy - 9, cw + 18, ch + 18, "#F6F0E4", r=7)
            with clip(c, skia.Rect.MakeXYWH(cxx, cyy, cw, ch)):
                rect(c, cxx, cyy, cw, ch, "#E9DFD0")
                if d < 5 and show > 0 or d > 0:
                    if d < 5:
                        with layer(c, show if lv + d == 0 else 1): c.save(); c.translate(cxx, cyy + (ch - cw * H / W) / 2); c.scale(cw / W, cw / W); lev(d + 1); c.restore()
            for sg in (-1, 1):
                hx, hy = sg * 176, 262; limb(c, sg * 196, 150, hx + sg * 26, hy + 34, 180, 172, mix(pal["coat"], pal["coat2"], .4 if sg < 0 else .7), 74, flip=-sg, handc=None, cuff=pal["shirt"]); circ(c, hx + sg * 4, hy, 33, pal["skin"]); line(c, hx, hy - 8, hx - sg * 34, hy - 4, pal["skin"], 22)
    lev(0); c.restore()
    mins = [0.5, 1, 2, 60]; a = ease(r4, -.3, .3)
    lab = "1 minute" if T.w("r4", "Two") < -.1 else "2 minutes" if T.w("r4", "hour") < -.4 else "1 hour"
    if a > 0: rect(c, 0, 890, W, 190, lin(0, 890, 0, H, [(0, INK, 0), (1, INK, .75 * a)])); text(c, lab, 960, 1020, 74, BONE, a, wght=200, track=.04)

_line = None
def queue(n=2880):
    """A path laid on the ground and seen in true perspective, one figure every 1.3 m."""
    global _line
    if _line is None:
        out, z, px, pz, need = [], 7.4, None, None, 0.0; F, CAM = 1120.0, 3.5
        X = lambda z: z * (.10 + .37 * math.sin(3.3 * math.log(z / 7.4) - .15)) - .5
        while len(out) < n:
            x = X(z)
            if px is not None: need -= math.hypot(x - px, z - pz)
            if need <= 0: out.append((960 + F * x / z, 428 + F * CAM / z, F * 1.8 / z / 300, len(out))); need += 1.3
            px, pz = x, z; z += .02 if z < 60 else .1
        _line = out[::-1]
    return _line

def plain(c, t, k=0.0):
    sky(c, [(0, "#0C1230"), (.32, "#33326A"), (.40, "#8A6BA0"), (1, "#8A6BA0")]); stars(c, t, 180, 55, .7, y1=380); glow(c, 1090, 425, 620, "#FFB98A", .5)
    rect(c, -300, 428, W + 600, 900, lin(0, 428, 0, H, [(0, "#6E5A92"), (.2, "#3A3870"), (1, "#14173A")]))

def tiny(c, x, y, s, f, a=1.0, glowk=0.0, i=0, t=0.0):
    """cheap figure for crowds"""
    H_ = 300 * s
    if H_ < 9:
        rect(c, x - 32 * s, y - 224 * s, 64 * s, 160 * s, f, a); rect(c, x - 16 * s, y - 290 * s, 32 * s, 60 * s, "#2A2140", a); return
    if H_ < 60:
        rect(c, x - 20 * s, y - 140 * s, 16 * s, 136 * s, YOU["leg"], a); rect(c, x + 5 * s, y - 140 * s, 16 * s, 136 * s, YOU["leg"], a); rect(c, x - 36 * s, y - 226 * s, 72 * s, 156 * s, f, a, r=18 * s); circ(c, x, y - 262 * s, 28 * s, YOU["skin"], a); circ(c, x - 3 * s, y - 270 * s, 28 * s, YOU["hair"], a)
        rect(c, x + 26 * s, y - 206 * s, 36 * s, 24 * s, "#F6F0E4", a); return

@scene("r5", -.6, 1.5)
def relay(c, T):
    """2,880 figures. That is how many links there are in a day."""
    van = T.b("r8"); q = T.t; gone = T.w("r8", "eighty") if van > 0 else -9
    c.save(); camera(c, 960, 540 + 50 * ease5(q, 0, 7), lerp(1.16, 1.0, ease5(q, 0, 7))); plain(c, T.g)
    n = 2880; pulse = (T.g * .24) % 1; show = ease(q, 0, 4.5); wave = ease(T.w("r8", "never"), -1.4, 2.6) * 1.02 if van > 0 else 0
    for x, y, s, i in queue():
        u = i / n
        if u > show * 1.05: continue
        if not (-260 < x < W + 260): continue
        a = 1 - ease(wave, u ** .5 * .9 - .02, u ** .5 * .9 + .10) if i or wave < 1.0 else 1 - ease(T.w("r8", "existed"), -.1, .6)
        if i == 0: a = 1
        if a <= .01:
            continue
        k = mix(YOU["coat"], "#8A6BA0", u ** .8 * .75)
        if 300 * s >= 60:
            with layer(c, a) if a < 1 else at(c): walker(c, x, y, s, YOU, 0, stride=0, arm=(46, -196), hd=dict(look=(.2, .4))); rect(c, x + 34 * s, y - 224 * s, 44 * s, 30 * s, "#F6F0E4", a)
        else: tiny(c, x, y, s, k, a)
        d = abs(((1 - pulse) ** 5) - u)       # a light passing down the line
        if d < .004 and wave == 0 and s < .8: glow(c, x + 40 * s, y - 205 * s, clamp(210 * s, 16, 130), CYAN, (.8 if s < .5 else .4) * (1 - d / .004))
    c.restore(); a = ease(T.w("r5", "eighty"), -.6, .6) * (1 - ease(T.b("r6"), -.6, .3)); text(c, "2,880", 960, 230, 150, BONE, a, wght=200, track=.04)

@scene("r6", -.4, 1.2)
def noise(c, T):
    """The same sentence after n copies, each letter with a 1% chance of going wrong."""
    sky(c, [(0, "#2B2145"), (1, "#4A3550")]); glow(c, 960, 460, 1000, WARM, .25)
    q = T.w("r6", "copy"); seven = T.b("r7"); src = "Take the later train. Call her first."
    n = int(1 + 620 * ein(q, .2, 9.5) ** .9) if q > .2 else 1; n = min(n, 700); r = random.Random(17); s = list(src); al = "abcdefghijklmnopqrstuvwxyz,.  '"
    hist = {}
    for g in range(n):
        for j in range(len(s)):
            if r.random() < .0045: s[j] = r.choice(al)
    s = "".join(s); 
    for d in range(5, 0, -1):
        with at(c, 960 + d * 13, 470 - d * 11, 1, .012 * d - .03): rect(c, -640, -190, 1280, 380, mix("#E9DFD0", "#4A3550", .16 * d), r=12)
    with at(c, 960, 480 + 2 * math.sin(T.g), 1, -.03):
        rect(c, -640, -190, 1280, 380, "#F6F0E4", r=12); line(c, -560, 66, 560, 66, "#8D93B5", 1.6, .5); hand(c, s, 0, 46, 88, mix("#232A55", "#6A3A4E", clamp(n / 600)), 1, prog(T.t, .2, 1.8), align="c")
        ns = ease(seven, -.4, 2.4)
        if ns > 0:
            rr = random.Random(int(T.g * 6))
            for i in range(int(90 * ns)): x, y = rr.uniform(-580, 580), rr.uniform(-120, 140); c.drawPath(curve([(x + 20 * k, y + rr.uniform(-26, 26)) for k in range(5)]), stroke("#3A2A44", 3.4, .5 * ns))
    a = ease(q, 0, .8); text(c, "copy", 860, 850, 40, BONE, .7 * a, align="r"); text(c, f"{n}", 884, 850, 62, BONE, a, align="l", wght=300)
    p = .99 ** n; pt = ("%.0f%%" % (100 * p) if p > .095 else "%.1f%%" % (100 * p) if p > .001 else "nothing"); text(c, "still true", 860, 930, 40, CYAN, .75 * a, align="r"); text(c, pt, 884, 930, 62, CYAN, a, align="l")
    x0, w = 560, 800; rect(c, x0, 972, w, 6, BONE, .15 * a, r=3); rect(c, x0, 972, w * p, 6, CYAN, a, r=3)

@scene("r8", -.5, 1.4)
def unmade(c, T):
    relay(c, T)

# ------------------------------------------------------------------ alone with it
@scene("y1", -1.6, 1.8, "dip")
def months(c, T):
    """Streetlight to streetlight."""
    g = T.t; cam = 96 * g; sky(c, [(0, "#141A3E"), (.7, "#4A3F72"), (1, "#7A5F86")]); city(c, T.g, -30, 60, W + 80, 700, 23, .55); wash(c, "#2B2A5E", .28); y = 900
    rect(c, -200, y, W + 400, 400, lin(0, y, 0, H, [(0, "#2A2C5E"), (1, "#0E1230")]))
    for i in range(-1, 8):
        x = i * 620 + 400 - cam
        if -420 < x < W + 420: rect(c, x - 6, 330, 12, 572, "#0B1022"); rect(c, x - 6, 322, 104, 12, "#0B1022", r=6); beam(c, x + 90, 340, 26, x + 90, 960, 200, WARM, .42); glow(c, x + 90, 342, 170, AMBER, .75); c.drawOval(skia.Rect.MakeLTRB(x - 90, y - 4, x + 270, y + 44), rad(x + 90, y + 20, 180, [(0, WARM, .30), (1, WARM, 0)]))
    for i in range(3):              # couples, passing the other way
        x = 2300 + i * 900 - cam * 1.9; s = 1.12
        if -200 < x < W + 300: walker(c, x, y + 8, s, other(60 + i), g * .8 + i, face=-1, hd=dict(mouth=.8, hair=("long", "bun", "short")[i])); walker(c, x + 88, y + 8, s, other(70 + i), g * .8 + i + .3, face=-1, hd=dict(mouth=.8, look=(.6, 0)))
    walker(c, 760, y + 14, 1.3, YOU, g * .74, hd=dict(look=(-.2, .5), brow=.4, mouth=-.4), lean=.05); rain(c, T.g, 70, 9, .16)

@scene("y2", -.4, 1.2)
def leaning(c, T):
    """Two voices and a fifth of a second."""
    sky(c, [(0, "#3A2F5C"), (1, "#8A5F78")]); glow(c, 960, 520, 800, AMBER, .28); q = T.w("y2", "gap"); lean3 = ease5(T.b("y3"), -.4, 2.2)
    for sg, pal, hr in ((-1, dict(other(33), coat="#A65C6B", coat2="#6E3A4C", hair="#3A2A3A"), "short"), (1, dict(other(38), coat="#4D8E98", coat2="#2F5F70", hair="#1C1730"), "bun")):
        X = 960 + sg * (590 - 110 * lean3); talk = max(0, math.sin(T.g * 1.15 + (0 if sg < 0 else math.pi)))
        c.save(); c.translate(X, 560); c.scale(-sg, 1); c.rotate(7 * lean3); c.scale(1.9, 1.9)
        c.drawPath(path('M', -120, 330, 'C', -116, 190, -70, 128, -26, 108, 'L', 32, 104, 'C', 74, 134, 104, 190, 112, 330, close=True), fill(pal["coat"])); head(c, 0, 0, 100, pal, "side", hair=hr, mouth=.4 + .5 * talk, look=(.2, 0), blink=bump((T.g + sg) % 4.3, 0, .24, .1)); c.restore()
    # speech, drawn as blocks of sound on a line of time
    y = 200; W_ = 1500; x0 = 210; sp = 110; gp = 26; a = ease(T.t, .4, 1.4) * (1 - ease(lean3, .2, .9)); cyc = 1180; off = (T.t * sp) % (2 * cyc)
    with clip(c, skia.Rect.MakeXYWH(x0, y - 110, W_, 260)):
        for k in range(-3, 6):
            for sd in (0, 1):
                bx = x0 + W_ * .62 + k * (2 * 470 + 2 * gp) + sd * (470 + gp) - (T.t * sp) % (940 + 2 * gp)
                kk = "#F2B8A0" if sd == 0 else "#B9C4F2"
                for j in range(33): hh = (12 + 52 * abs(math.sin(j * 1.7 + sd * 2 + k)) * abs(math.sin(j * .5 + 1))) * math.sin(math.pi * (j + .5) / 33) ** .4; line(c, bx + 8 + j * 14, y - hh + sd * 46, bx + 8 + j * 14, y + hh + sd * 46, kk, 7, .85 * a)
    if q > -.3:
        g_ = ease(q, -.2, .7) * a; text(c, "0.2 s", 960, 390, 82, BONE, g_, wght=200); text(c, "between one voice and the next", 960, 444, 36, BONE, .75 * g_)
    s = lean3
    if s > 0: glow(c, 960, 560, 330, "#FFE1B0", .55 * s); circ(c, 960, 560, 74, stroke("#FFE7C2", 3, .8 * s, dash=(3, 9))); motes(c, T.g, 26, 13, .9 * s, "#FFE7C2", (800, 400, 320, 320), 4)

@scene("y4", -.4, 1.2)
def early_laugh(c, T):
    sky(c, [(0, "#2A2348"), (1, "#5C3F5E")]); glow(c, 960, 260, 900, AMBER, .22)
    for i in range(13): x = 60 + i * 150; yy = 96 + 34 * math.sin(i * 1.3); circ(c, x, yy, 9, WARM, .6); glow(c, x, yy, 60, AMBER, .35)
    me = bump(T.w("y4", "laugh"), -.3, 3.0, .35); them = ease(T.w("y4", "everybody"), .1, .7) * (1 - ease(T.e("y4"), .6, 1.6)); again = ease(T.w("y4", "again"), -.8, .1); fake = again * (1 - ease(T.e("y4"), .5, 1.4))
    P = [(330, 1, "long"), (690, 2, "short"), (1300, 4, "bun"), (1640, 7, "short")]
    for i, (x, sd, hr) in enumerate(P):
        j = abs(math.sin(T.g * 17 + i * 2)); l = 1 if x < 960 else -1; bust(c, x, 540 - 8 * j * them, .72, other(sd + 30), T.g, hair=hr, mouth=lerp(.0, 1.6, them), blink=1 if them > .5 else 0, tilt=.08 * (-1) ** i * them, brow=.6 * me * (1 - them), look=(.8 * l * max(me, .3) * (1 - them), 0), hands=[(-120, 380), (120, 380)])
    wash(c, "#2A2348", .30 * (1 - them) * ease(T.t, 0, 1.5))
    jj = abs(math.sin(T.g * 16)) * me; bust(c, 985, 520 - 9 * jj, .84, YOU, T.g, mouth=lerp(-.35, 1.6, max(me, fake * .62)), blink=1 if me > .5 else 0, tilt=.08 * me, brow=.7 * (1 - me), look=(0, .4 * (1 - me)), hands=[(-120, 380), (120, 380)])
    for i in range(7): 
        u = (T.g * .55 + i / 7) % 1; 
        if me > .1: text(c, "ha", 985 + 90 * math.sin(i * 5), 380 - 170 * u, 44, CYAN, .85 * me * math.sin(math.pi * u))
        if them > .1: text(c, "ha", P[i % 4][0] + 60 * math.sin(i * 5), 390 - 190 * u, 44, WARM, .8 * them * math.sin(math.pi * u))
    rect(c, -300, 850, W + 600, 400, lin(0, 850, 0, H, [(0, "#7A5250"), (.15, "#5A3A44"), (1, "#2A1C30")]))
    for x in (210, 520, 860, 1180, 1500, 1780): rect(c, x, 762, 62, 92, lin(0, 762, 0, 854, [(0, "#E9DFC8", .8), (.22, "#E9DFC8", .8), (.23, "#B9822A", .8), (1, "#8F5A24", .8)]), r=7)

@scene("y5", -.5, 1.3)
def neurons(c, T):
    """Dopamine cells answer surprise, not pleasure. Then the answer moves."""
    sky(c, [(0, "#1A1030"), (1, "#3A1F48")]); r = random.Random(9); s1 = T.w("y5", "fire"); s2 = T.w("y5", "knew"); s3 = T.w("y5", "first")
    f1 = bump(s1, -.15, 2.2, .3); quiet = ease(s2, -.3, 1.0); f3 = bump(s3, -.5, 2.6, .35)
    N = [(r.uniform(60, W - 60), r.uniform(60, 700), r.uniform(.6, 1.35), r.random()) for _ in range(30)]
    for i, (x, y, s, p) in enumerate(N):
        for j in range(5):
            a = p * 6.28 + j * 1.256 + .06 * math.sin(T.g * .7 + i); L = (110 + 90 * ((i * 7 + j * 13) % 10) / 10) * s; ex, ey = x + math.cos(a) * L, y + math.sin(a) * L; q = path('M', x, y, 'Q', x + math.cos(a + .4) * L * .5, y + math.sin(a + .4) * L * .5, ex, ey); c.drawPath(q, stroke("#6A3F7A", 6 * s, .6)); fl = max(f1, f3 * .9)
            if fl > .05: k = (T.g * 1.4 + p + j * .2) % 1; px, py, _ = along(q, k); circ(c, px, py, 6 * s, "#FFE1B0", fl); 
        hot = max(f1, f3 * .9) * (.6 + .4 * math.sin(T.g * 16 + i * 3)); circ(c, x, y, 25 * s, mix("#7A4A8C", "#FFD08A", hot)); glow(c, x, y, 150 * s, AMBER, .75 * hot); circ(c, x, y, 9 * s, mix("#4A2A5C", "#FFFFFF", hot))
    # the record: sign, then reward
    rect(c, -10, 720, W + 20, 400, "#150C28", .92); y = 960; x0, x1 = 200, 1720; cue, rew = 640, 1360
    for x, l, k in ((cue, "first sign", CYAN), (rew, "the good thing", AMBER)): 
        a = 1 if x == rew else ease(s2, -.2, .8); line(c, x, 770, x, 1000, k, 2.4, .6 * a, dash=(3, 9)); text(c, l, x, 1044, 36, k, .95 * a)
    pts = []; k = ease(T.t, .2, 2.0)
    for i in range(300):
        x = x0 + (x1 - x0) * i / 299; jig = 6 * math.sin(i * 1.9 + T.g * 3) + 5 * math.sin(i * .83 - T.g * 2); sp = lambda c_, h: h * math.exp(-((x - c_ - 22) / 26) ** 2)
        pts.append((x, y - jig - sp(rew, 170 * ease(s1, -.2, .3) * (1 - quiet)) - sp(cue, 170 * ease(s3, -.6, .2)) * 1.0))
    c.drawPath(partial(poly(pts, False), k), stroke("#FFE1B0", 4.5))

@scene("y6", -.5, 1.2)
def read_the_last_page(c, T):
    """Joy moves. The moment turns up without it."""
    sky(c, [(0, "#1D2150"), (1, "#54477F")]); u = T.t; mv = ease5(T.w("y6", "moves"), -.4, 1.6); al = ease(T.w("y6", "early"), -.6, .6); mo = T.w("y6", "moment"); y = 800
    line(c, 120, y, 1800, y, BONE, 2.4, .4); xr, xe = 1360, 560; jx = lerp(xr, xe, mv); ow = ease(T.w("y6", "own"), -.4, .8)
    kiss = ease(T.w("y6", "kiss"), -.4, .5); goal = bump(T.w("y6", "goal"), -.4, .9, .3); pun = bump(T.w("y6", "punchline"), -.4, .9, .3); rd = ease(T.w("y6", "standing"), -.2, .8)
    fade_first = 1 - ease(mo, -.6, .4)
    glow(c, jx, y - 190, 460, AMBER, .85 * fade_first); circ(c, jx, y - 190, 52, "#FFE7B8", fade_first); 
    for i in range(12): a = i * math.pi / 6 + T.g * .3; line(c, jx + 72 * math.cos(a), y - 190 + 72 * math.sin(a), jx + (90 + 10 * math.sin(T.g * 3 + i)) * math.cos(a), y - 190 + (90 + 10 * math.sin(T.g * 3 + i)) * math.sin(a), WARM, 5, .9 * fade_first)
    with layer(c, 1 - .75 * ease(mo, -.4, .6)): walker(c, xe - 120, y, 1.1, YOU, 0, stride=0, hd=dict(mouth=.9 * al, look=(.4, -.4)))
    with layer(c, max(.25, ease(mo, -.6, .5))):
        for i, (x, k) in enumerate(((xr - 270, 0), (xr + 250, 2), (xr + 370, 3))): jmp = 50 * abs(math.sin(T.g * 5 + i)) * goal; walker(c, x, y - jmp, 1.1, other(80 + k), 0, face=1 if x < xr else -1, stride=0, arm=(74, -318) if goal > .3 else (30, -190), hd=dict(mouth=1.6 * max(goal, pun), hair=("long", "short", "short", "bun")[k]))
        kx = lerp(150, 62, kiss); walker(c, xr + kx, y, 1.1, LOVE, 0, face=-1, stride=0, lean=.10 * kiss, hd=dict(hair="long", blink=kiss, mouth=.7)); 
        walker(c, xr, y, 1.1, YOU, 0, stride=0, hd=dict(mouth=-.15, look=(-.1, .5 * rd), brow=.3))
    text(c, "30 s", (xe + xr) / 2, y + 84, 44, BONE, .8 * mv); 
    for i in range(31): x = xe + (xr - xe) * i / 30; line(c, x, y + 12, x, y + 28, BONE, 2.4, .6 * mv)

def handshape(c, x, y, s, k, rot=0.0, reach=0.0):
    """an open hand, pointing right"""
    with at(c, x, y, s, rot):
        rect(c, -520, -62, 400, 124, mix(k, INK, .0), r=40); c.drawPath(path('M', -170, -60, 'C', -110, -92, -20, -96, 40, -72, 'L', 60, 60, 'C', 10, 96, -100, 92, -170, 62, close=True), fill(k))
        for i, (fy, L, a) in enumerate(((-60, 150, -.05), (-22, 172, -.01), (17, 162, .03), (53, 128, .08))): line(c, 26, fy, 26 + L * math.cos(a + .1 * reach), fy + L * math.sin(a + .1 * reach), mix(k, INK, .03 * i), 37)
        line(c, -90, -64, 12, -132, mix(k, INK, .05), 40)

@scene("y7", -.5, 1.3)
def own_hand(c, T):
    """The other hand turns out to be yours."""
    k8 = ease5(T.b("y8"), .4, 5.5); own = ease5(T.w("y8", "own"), -2.2, .6); sky(c, [(0, mix("#5C6FB8", "#3A3A5C", k8)), (.6, mix("#C98BA6", "#5A5670", k8)), (1, mix("#F2B8A0", "#6A6478", k8))])
    glow(c, 960, 470, 820, "#FFE1B0", .34 * (1 - k8)); q = T.w("y7", "touch"); touch = ease(q, -1.2, .1)
    mine, theirs = YOU["skin"], mix(LOVE["skin"], YOU["skin"], own); g = lambda k: mix(k, "#8D8A9C", .55 * k8)
    gap = lerp(210, 0, touch)
    c.save(); c.translate(960 - 208 - gap, 560 + 7 * math.sin(T.g * .9)); c.rotate(-4); handshape(c, 0, 0, 1.05, g(mine)); rect(c, -900, -86, 480, 172, g(YOU["coat"]), r=20); rect(c, -440, -78, 40, 156, g(YOU["shirt"]), r=10); c.restore()
    c.save(); c.translate(960 + 208 + gap, 540 - 7 * math.sin(T.g * .9)); c.scale(-1, 1); c.rotate(-4); handshape(c, 0, 0, 1.05, g(theirs)); sl = mix(LOVE["coat"], YOU["coat"], own); rect(c, -900, -86, 480, 172, g(sl), r=20); rect(c, -440, -78, 40, 156, g(mix(LOVE["shirt"], YOU["shirt"], own)), r=10); c.restore()
    dn = ease(T.w("y7", "turns"), -.2, 1.4); 
    for i in range(4): u = (T.g * .5 + i / 4) % 1; c.drawCircle(960, 545, 40 + 330 * u, stroke("#FFF1CC", 6, touch * (1 - u) * (1 - .9 * dn) * .9))
    glow(c, 960, 545, 230, "#FFF1CC", .42 * touch * (1 - .85 * dn))
    # a dial, turning down
    a = ease(T.w("y7", "predicts"), -.4, .5) * (1 - ease(T.b("y8"), 0, 1.4)); 
    if a > 0:
        x, y = 960, 880; circ(c, x, y, 74, "#2A2F5E", a); circ(c, x, y, 58, "#C9CFE6", a); th = lerp(2.3, -2.3, dn); line(c, x, y, x + 46 * math.sin(th), y - 46 * math.cos(th), INK, 9, a)
        for i in range(11): t_ = -2.3 + 4.6 * i / 10; on = th > t_ - .1; line(c, x + 90 * math.sin(t_), y - 90 * math.cos(t_), x + 106 * math.sin(t_), y - 106 * math.cos(t_), AMBER if on else BONE, 5, a * (1 if on else .3))
    if k8 > 0:                     # rain that fades before it lands
        rain(c, T.g, 120, 31, .4 * k8 * (1 - .5 * own), "#C9CFE6", v=620, slant=.05)

# ------------------------------------------------------------------ dread
def boltp(x, y, s): return path('M', x + 10 * s, y - 60 * s, 'L', x - 34 * s, y + 8 * s, 'L', x - 4 * s, y + 8 * s, 'L', x - 14 * s, y + 62 * s, 'L', x + 34 * s, y - 14 * s, 'L', x + 4 * s, y - 14 * s, close=True)

@scene("y9", -.6, 1.6, "dip")
def dread(c, T):
    """A small one later or a bigger one now."""
    sky(c, [(0, "#1A1622"), (1, "#3A2A3E")]); glow(c, 960, 120, 900, "#E9DFD0", .20); beam(c, 960, -40, 110, 960, 1000, 430, "#E9DFD0", .28); rect(c, -200, 880, W + 400, 400, "#17131F"); c.drawOval(skia.Rect.MakeLTRB(620, 868, 1300, 990), fill("#E9DFD0", .07))
    ch = T.w("y10", "choice"); sm = ease(T.w("y10", "small"), -.3, .5); bg = ease(T.w("y10", "bigger"), -.3, .5); pick = ease(T.w("y10", "kept"), -.2, .9); live = ease5(T.b("y12"), -.5, 1.8); w27 = ease(T.b("y11"), .2, 1.4)
    jit = 1.6 * math.sin(T.g * 33) * (.3 + .7 * bg)
    # chair and sitter
    X, Y = 960, 900; k = "#4A3A52"
    for x in (-78, 62): rect(c, X + x, Y - 160, 16, 170, k)
    rect(c, X - 96, Y - 176, 192, 24, k, r=6); rect(c, X - 96, Y - 420, 20, 270, k, r=8)
    with at(c, X + jit * .5, Y): 
        for s_, d in ((1, 12), (0, 0)): c.drawPath(path('M', -34 + d, -186, 'L', 92 + d, -182, 'L', 88 + d, -8), stroke(mix(YOU["leg"], INK, .35 * s_), 40)); c.drawPath(path('M', 82 + d, -4, 'L', 118 + d, -4), stroke(YOU["shoe"], 20))
        c.drawPath(path('M', -70, -170, 'C', -84, -270, -72, -352, -28, -366, 'L', 22, -366, 'C', 56, -350, 58, -270, 50, -170, close=True), fill(YOU["coat"])); head(c, 6, -426, 50, YOU, "side", brow=.9, mouth=-.8, look=(.1, .3), blink=bump(T.g % 2.3, 0, .2, .09)); limb(c, -8, -330, 86, -196, 84, 82, YOU["coat2"], 40, flip=1, handc=YOU["skin"], hr=17)
        c.drawPath(path('M', 100, -190, 'C', 200, -150, 220, -30, 330, -20, 'L', 900, -20), stroke(CORAL, 5, .8))
    # the line of time with the two offers on it
    a = max(sm, bg) * (1 - live); y = 250; x0, x1 = 300, 1620
    if a > 0:
        line(c, x0, y + 110, x1, y + 110, BONE, 2.4, .4 * a); text(c, "now", x0, y + 168, 38, BONE, .8 * a); text(c, "27 s", x1, y + 168, 38, BONE, .8 * w27)
        for i in range(28): xx = x0 + (x1 - x0) * i / 27; line(c, xx, y + 100, xx, y + 120, BONE, 2.2, .55 * a)
        glow(c, x1, y, 130, AMBER, .5 * sm * (1 - .6 * pick) * (1 - live)); c.drawPath(boltp(x1, y + 20, .72), fill(AMBER, sm * (1 - .55 * pick) * (1 - live))); s = 1.35 + .25 * pick + .05 * math.sin(T.g * 9) * pick
        glow(c, x0, y, 300, CORAL, (.55 + .3 * pick) * bg * (1 - live)); c.drawPath(boltp(x0, y - 10, s), fill(CORAL, bg * (1 - live)))
    if live > 0:
        wash(c, "#0E0B14", .55 * live); ring(c, X + 10, Y - 260, lerp(560, 330, live), lit=30, color=CORAL, a=live, gl=.10); 
        q = (T.g * .5) % 1; c.drawCircle(X + 10, Y - 260, 330 - 260 * q, stroke(CORAL, 2.4, .35 * live * (1 - q)))

@scene("y13", -.6, 1.3)
def kerb(c, T):
    """Every intention shows you how it ends."""
    sky(c, [(0, "#2A3268"), (.6, "#8A6BA0"), (1, "#C98BA6")]); city(c, T.g, -30, 40, W + 80, 560, 29, .5); wash(c, "#5A4E8C", .35); rect(c, -200, 600, W + 400, 90, "#6F6A98"); rect(c, -200, 690, W + 400, 500, lin(0, 690, 0, H, [(0, "#3A3C70"), (1, "#1C2048")]))
    for i in range(6): c.drawPath(poly([(760 + i * 150, 720), (850 + i * 150, 720), (900 + i * 190, 1080), (770 + i * 190, 1080)]), fill(BONE, .13))
    rect(c, -200, 690, 760, 500, "#6F6A98"); rect(c, 548, 690, 14, 500, "#C9CFE6", .6); y = 930; gone = ease(T.w("y13", "proofreading"), -.4, .8)
    tries = [(T.w("y13", "step"), "walk"), (T.w("y13", "wait"), "wait"), (T.w("y13", "kindly"), "kind"), (T.w("y13", "all"), "turn")]
    for i, (q, k) in enumerate(tries):
        a = bump(q, -.6, 2.8, .4) * .8
        if a <= 0: continue
        u = clamp((q + .6) / 2.8)
        with layer(c, a, tint=CYAN):
            if k == "walk": walker(c, 460 + 980 * u, y + 6, 1.5, YOU, u * 3.2, hd=dict(mouth=.4)); 
            elif k == "wait": standing_front(c, 460 + 60 * u, y + 4, 1.5, YOU, T.g, look=(.9, 0))
            elif k == "kind": walker(c, 700 + 90 * u, y + 40, 1.5, YOU, 0, stride=0, arm=(70, -190), hd=dict(mouth=.8)); walker(c, 1010, y + 40, 1.5, LOVE, 0, face=-1, stride=0, arm=(60, -180), hd=dict(hair="long", mouth=.8))
            else: walker(c, 460 - 420 * u, y + 6, 1.5, YOU, u * 1.6, face=-1, hd=dict(mouth=-.5)); walker(c, 1010 + 260 * u, y + 40, 1.5, LOVE, u * 1.4, stride=1, hd=dict(hair="long", mouth=-.4))
        s = ease(q, 1.3, 1.9)
        if s > 0:                 # a red line through it
            X = (460 + 980 * u) if k == "walk" else 510 if k == "wait" else 880 if k == "kind" else 660; w = 190 if k in ("walk", "wait") else 330
            c.drawPath(partial(curve([(X - w, y - 170), (X - w * .3, y - 200), (X + w * .3, y - 176), (X + w, y - 208)]), s), stroke(CORAL, 8, min(1, a * 1.3)))
    walker(c, 460, y, 1.5, YOU, 0, stride=0, hd=dict(look=(.4 + .4 * wob(T.g * 2, 3), .2), brow=.7, mouth=-.3, blink=bump(T.g % 3.1, 0, .22, .1)))
    if gone > 0:
        wash(c, INK, .5 * gone); r = random.Random(3)
        for i in range(12): x, yy = 640 + (i % 4) * 300, 230 + (i // 4) * 190; k = ease(gone, i / 16, i / 16 + .35); line(c, x, yy, x + 220 * k, yy + 3 * math.sin(i), BONE, 9, .28 * k); c.drawPath(partial(curve([(x - 10, yy + 6), (x + 80, yy - 8), (x + 150, yy + 8), (x + 236, yy - 6)]), clamp(k * 1.5 - .5)), stroke(CORAL, 6, .9))

# ------------------------------------------------------------------ the question
def dining(c, t, dark=0.0):
    sky(c, [(0, "#2A2348"), (1, "#5A3F5E")]); glow(c, 960, 420, 1000, AMBER, .30); wx, wy, ww, wh = 660, 110, 600, 420
    rect(c, wx - 16, wy - 16, ww + 32, wh + 32, "#1A1530", r=4); rect(c, wx, wy, ww, wh, lin(0, wy, 0, wy + wh, [(0, "#10173A"), (1, "#33326A")]))
    with clip(c, skia.Rect.MakeXYWH(wx, wy, ww, wh)): stars(c, t, 40, 77, .6, y1=wy + 200, x0=wx, x1=wx + ww); city(c, t, wx, wy, ww, wh, 31, .8)
    return wx, wy, ww, wh

def book(c, x, y, s, t=0, a=1.0, face=-1):
    with at(c, x, y, s * face, 0, s): c.drawPath(path('M', 0, 0, 'L', -96, -30, 'L', -96, -150, 'L', 0, -122, 'L', 96, -150, 'L', 96, -30, close=True), fill("#A65C6B", a)); c.drawPath(path('M', 0, -8, 'L', -86, -36, 'L', -86, -142, 'L', 0, -114, 'L', 86, -142, 'L', 86, -36, close=True), fill("#F6F0E4", a)); line(c, 0, -10, 0, -114, "#8D7A8E", 2, .6 * a)

def seated(c, x, y, s, pal, face, t, book_=False, armt=None, **hd):
    """side-on, behind a table; x,y = table line"""
    with at(c, x, y, s * face, 0, s):
        b = 1.6 * math.sin(t * 1.3); c.drawPath(path('M', -104, 60, 'C', -112, -90, -84, -196, -30, -214 + b, 'L', 30, -214 + b, 'C', 76, -196, 88, -90, 80, 60, close=True), lin(-100, 0, 90, 0, [(0, pal["coat2"]), (.6, pal["coat"]), (1, pal["coat"])])); head(c, 8, -300 + b, 74, pal, "side", **hd); 
        tx, ty = armt or (150, -16); limb(c, -6, -168 + b, tx, ty, 118, 112, mix(pal["coat"], pal["coat2"], .5), 48, flip=1, handc=pal["skin"], hr=20, cuff=pal["shirt"])

@scene("q1", -1.4, 1.8, "dip")
def the_question(c, T):
    """The answer is seen. The question is not asked."""
    z = lerp(1.0, 1.16, ease5(T.t, 0, 26)); c.save(); camera(c, 960, lerp(540, 480, ease5(T.t, 0, 26)), z); wx, wy, ww, wh = dining(c, T.g)
    see = ease(T.w("q3", "window"), -.4, 1.2) * (1 - ease(T.b("q5"), -.4, 1.6)); f = T.w("q3", "face"); arr = ease(T.w("q3", "arrange"), -.6, .8)
    mean = ease(T.b("q2"), 0, 1.4) * (1 - ease(T.b("q5"), .3, 1.4)); 
    if see > .01:
        with clip(c, skia.Rect.MakeXYWH(wx, wy, ww, wh)):
            with layer(c, .95 * see, tint=CYAN):
                rect(c, wx, wy, ww, wh, "#1A2550", .8); up = ease(f, -1.6, -.4); bust(c, 960, wy + 268, 1.18, LOVE, T.g * .8, hair="long", look=(0, lerp(.9, -.05, up)), brow=lerp(0, 1.15, ease(f, -.4, .7)) * (1 - .5 * arr), mouth=lerp(0, -1.25, ease(f, -.1, 1.1)) * (1 - .8 * arr), blink=bump(f, 1.2, 1.6, .15), tilt=.03 * up)
    window_bars(c, wx, wy, ww, wh, frame="#1A1530", bars=(0, 0)); 
    if see > 0: glow(c, 960, 320, 620, CYAN, .20 * see)
    know = ease(T.b("q4"), -.1, .8); Y = 800
    seated(c, 480, Y, 1.25, YOU, 1, T.g, look=(.1, .1 + .4 * know), brow=.3 + .7 * mean, mouth=lerp(.1, -.5, know) + .4 * bump(T.b("q5"), 1.0, 3.0, .4), blink=bump(T.b("q4"), .6, 1.3, .25), armt=(lerp(150, 188, mean), lerp(-16, -34, mean)))
    bk = 1 - bump(T.b("q5"), .2, 3.6, .6); seated(c, 1440, Y, 1.25, LOVE, -1, T.g + 2, hair="long", look=(0, .8 * bk), mouth=.15 + .3 * (1 - bk), brow=.3 * (1 - bk), armt=(150, -40)); book(c, 1232, Y - 6, 1.0)
    rect(c, 170, Y - 6, 1580, 34, lin(0, Y - 6, 0, Y + 28, [(0, "#B98468"), (1, "#6A4350")]), r=10); rect(c, 300, Y + 26, 30, 400, "#3A2338"); rect(c, 1590, Y + 26, 30, 400, "#3A2338")
    lamp(c, 960, 150, .92, 1, shade="#5A3550", cord=500, spill=.8) if False else None
    rect(c, 930, Y - 70, 60, 66, "#7E8CC4", r=8); [line(c, 960, Y - 66, 960 + 40 * math.cos(-1.57 + (i - 2) * .32), Y - 66 - 110 * math.cos((i - 2) * .32), "#4D8E7A", 6) for i in range(5)]; [circ(c, 960 + 40 * math.cos(-1.57 + (i - 2) * .32), Y - 176 + 10 * abs(i - 2), 15, "#F2B8A0") for i in range(5)]
    for x in (690, 1130): c.drawOval(skia.Rect.MakeXYWH(x - 40, Y - 14, 80, 14), fill("#F3EBDD", .8)); rect(c, x - 24, Y - 48, 48, 40, "#F3EBDD", r=9)
    c.restore()

@scene("q6", -.6, 1.6)
def across_a_table(c, T):
    """The table gets longer. The window gets smaller."""
    k = ease5(T.t, 0, 11); z = lerp(1.7, .72, k); sky(c, [(0, "#0E1330"), (1, "#2B2A5E")]); stars(c, T.g, 160, 78, .7)
    c.save(); camera(c, 960, 600, z); r = random.Random(12)
    rect(c, 200, -700, 1520, 2400, "#232652"); rect(c, 200, -700, 1520, 14, "#33386E")
    for i in range(5):
        for j in range(9):
            x, y = 262 + i * 290, -620 + j * 230
            if j == 5 and 1 <= i <= 3: continue
            on = r.random() < .42; rect(c, x, y, 230, 150, mix("#E8A24A", "#FFD9A3", r.random()) if on else "#1A1D46", .85 if on else 1, r=4); rect(c, x + 110, y, 8, 150, "#232652")
    X, Y, w, h = 552, 530, 816, 150; rect(c, X, Y, w, h, lin(0, Y, 0, Y + h, [(0, "#FFE1B0"), (1, "#E8A24A")]), r=4); glow(c, 960, 606, 620, AMBER, .5)
    with clip(c, skia.Rect.MakeXYWH(X, Y, w, h)):
        d = lerp(150, 330, k); seated(c, 960 - d, Y + 128, .30, {q: mix(v, INK, .55) for q, v in YOU.items()}, 1, T.g, eyes=False); seated(c, 960 + d, Y + 128, .30, {q: mix(v, INK, .55) for q, v in LOVE.items()}, -1, T.g, eyes=False, hair="long"); book(c, 960 + d - 48, Y + 127, .24); rect(c, 960 - d - 40, Y + 126, 2 * d + 80, 9, "#5E3D42", r=3)
    c.restore(); wash(c, INK, .35 * ease(T.left, 3.0, .5) if T.left < 3 else 0)

# ------------------------------------------------------------------ the room
def ward(c, t, z=0):
    sky(c, [(0, "#1B2A48"), (1, "#3E5674")]); wx, wy, ww, wh = 700, 110, 760, 470
    rect(c, wx - 14, wy - 14, ww + 28, wh + 28, "#C9D6DE", r=4); rect(c, wx, wy, ww, wh, lin(0, wy, 0, wy + wh, [(0, "#33527A"), (.7, "#C9A5B4"), (1, "#F2C9A8")]))
    with clip(c, skia.Rect.MakeXYWH(wx, wy, ww, wh)): hills(c, wy + 400, 20, 98, "#5B6F98", bottom=wy + wh + 9, x0=wx - 60, x1=wx + ww + 60, freq=2); hills(c, wy + 440, 14, 99, "#3F5478", bottom=wy + wh + 9, x0=wx - 60, x1=wx + ww + 60, freq=2.4)
    return wx, wy, ww, wh

def breath_curve(t, n=200, stop=None, x0=0, x1=1000, amp=60):
    """breath against time; amplitude dies at `stop` (seconds)."""
    pts = []
    for i in range(n):
        s = t + i / n * 12; a = 1.0 if stop is None else 1 - ease(s, stop - 2.0, stop); v = max(0, math.sin(s * 2 * math.pi / 4.4)) ** 1.5 * a
        pts.append((x0 + (x1 - x0) * i / n, -amp * v))
    return pts

@scene("h1", -1.8, 2.6, "dip")
def hospital(c, T):
    z = lerp(1.0, 1.14, ease5(T.t, 0, 24)); c.save(); camera(c, lerp(960, 930, ease5(T.t, 0, 24)), lerp(540, 590, ease5(T.t, 0, 24)), z); wx, wy, ww, wh = ward(c, T.g); st = T.w("h2", "stops"); see = ease(T.w("h2", "window"), -.4, 1.2)
    B = .5 + .5 * math.sin(T.g * 2 * math.pi / 4.4); stopk = ease(st, -1.6, .2)
    if see > 0:
        with clip(c, skia.Rect.MakeXYWH(wx, wy, ww, wh)):
            rect(c, wx, wy, ww, wh, "#123A4C", .62 * see); y = wy + 250; amp = 74 * (1 - stopk)
            pts = [(wx + i * ww / 160, y - amp * max(0, math.sin((T.g + i * .05) * 2 * math.pi / 4.4)) ** 1.5) for i in range(161)]; c.drawPath(poly(pts, False), stroke(CYAN, 6, .95 * see)); glow(c, wx + ww / 2, y, 460, CYAN, .28 * see * (1 - .6 * stopk))
    window_bars(c, wx, wy, ww, wh, frame="#C9D6DE", bars=(1, 0)); rect(c, -300, 860, W + 600, 500, lin(0, 860, 0, H, [(0, "#2F4562"), (1, "#16233C")])); c.drawPath(poly([(700, 900), (1460, 900), (1240, 1120), (330, 1120)]), fill("#F2C9A8", .10))
    # bed
    line(c, 470, 640, 470, 960, "#9FB4C2", 16); line(c, 1500, 560, 1500, 960, "#9FB4C2", 16); rect(c, 462, 770, 1046, 44, "#D5E2E8", r=10); rect(c, 470, 730, 1030, 52, "#EDF2F2", r=22)
    c.save(); c.translate(1386, 700); c.rotate(-10); rect(c, -118, -62, 240, 92, "#FFFFFF", r=40); c.restore()
    with at(c, 1330, 664, 1, -math.pi / 2 + .22): head(c, 0, 0, 58, OLD, "side", eyes=False); c.drawPath(curve([(27, 0), (35, 5), (43, 2)]), stroke(mix(OLD["skin"], INK, .6), 3)); c.drawPath(curve([(33, 31), (41, 32), (48, 29)]), stroke(mix(OLD["skin"], INK, .5), 3))
    br = 7 * B; c.drawPath(path('M', 520, 744, 'C', 560, 700, 640, 690, 760, 694, 'C', 900, 690, 980, 668 - br, 1100, 664 - br, 'C', 1190, 660 - br, 1246, 690, 1262, 744, close=True), lin(0, 650, 0, 750, [(0, "#A9C6D2"), (1, "#7FA2B4")])); hx, hy = 1010, 700 - br * .5; circ(c, hx, hy - 6, 24, OLD["skin"]); line(c, hx + 24, hy - 4, hx + 126, hy + 4, "#EDF2F2", 38)
    # others in the room, who don't know yet
    walker(c, 1640, 940, 1.55, other(91), 0, face=-1, stride=0, hd=dict(hair="bun", look=(.1, .6), mouth=-.2, blink=bump(T.g % 3.9, 0, .24, .1))); walker(c, 1756, 952, 1.62, other(94), 0, face=-1, stride=0, hd=dict(look=(.1, .6), mouth=-.2, blink=bump((T.g + 2) % 4.4, 0, .24, .1)))
    # you, on a chair
    x = 800; rect(c, x - 130, 806, 190, 20, "#5B7288", r=6); rect(c, x - 130, 600, 18, 360, "#5B7288", r=6); rect(c, x + 44, 820, 16, 140, "#5B7288"); s3 = ease(T.b("h3"), -.4, 1.2); tk = ease5(T.w("h5", "take") if T.b("h5") > -5 else -5, -.3, 1.5)
    for d, kk in ((14, .4), (0, 0)): c.drawPath(path('M', x - 40 + d, 800, 'L', x + 92 + d, 806, 'L', x + 88 + d, 946), stroke(mix(YOU["leg"], INK, kk), 44)); c.drawPath(path('M', x + 80 + d, 952, 'L', x + 124 + d, 952), stroke(YOU["shoe"], 20))
    c.drawPath(path('M', x - 84, 816, 'C', x - 98, 690, x - 78, 590, x - 28, 572, 'L', x + 30, 572, 'C', x + 70, 590, x + 74, 690, x + 64, 816, close=True), lin(x - 90, 0, x + 70, 0, [(0, YOU["coat2"]), (.7, YOU["coat"])])); head(c, x + 8, 506, 54, YOU, "side", look=(.2, .3), brow=.6 + .4 * s3, mouth=-.5 * s3, blink=bump(st, 1.0, 2.0, .3))
    limb(c, x + 2, 620, lerp(x + 100, hx - 26, tk), lerp(780, hy - 2, tk), 122, 118, mix(YOU["coat"], YOU["coat2"], .5), 46, flip=1, handc=YOU["skin"], hr=19, cuff=YOU["shirt"])
    c.restore()

@scene("h5", 1.6, 1.8)
def hold(c, T):
    """All of it."""
    end = ease(T.t, 0, 1); n = 30 - prog(T.w("h5", "twentynine"), -1.0, 29.0) * 30; k = ease5(T.t, 0, 20); fade = ease(T.b("h6"), 1.0, 9.0)
    sky(c, [(0, mix("#2F4562", "#141C33", fade)), (1, mix("#7A6A88", "#2A2A48", fade))]); glow(c, 1200, 200, 1100, "#F2C9A8", .42 * (1 - .5 * fade)); c.save(); camera(c, 960, 560, lerp(1.0, 1.10, k)); y = 610 + 5 * math.sin(T.g * 1.43) * (1 - ease(T.w("h5", "twentynine"), 18, 24))
    rect(c, -300, 720, W + 600, 700, lin(0, 720, 0, H, [(0, mix("#A9C6D2", "#4A6078", fade)), (1, mix("#7FA2B4", "#2F4058", fade))])); 
    for i in range(6): c.drawPath(curve([(-100, 800 + i * 60), (500, 780 + i * 62), (1100, 812 + i * 58), (2050, 780 + i * 60)]), stroke("#FFFFFF", 3, .10 * (1 - fade)))
    # their hand, resting; yours, closing over it
    sk, yo = mix(OLD["skin"], "#2A2A48", .25 * fade), mix(YOU["skin"], "#2A2A48", .2 * fade); co = mix(YOU["coat"], "#2A2A48", .25 * fade)
    c.save(); c.translate(1090, y + 70); c.scale(-1, 1); handshape(c, 0, 0, 1.3, sk, .04); rect(c, -1200, -96, 700, 200, mix("#EDF2F2", "#4A6078", fade * .6), r=30); c.restore()
    kk = ease5(T.t, .4, 3.0); c.save(); c.translate(lerp(560, 850, kk), lerp(300, y - 4, kk)); c.rotate(lerp(30, 14, kk)); rect(c, -1100, -110, 760, 220, co, r=34); rect(c, -380, -92, 60, 184, mix(YOU["shirt"], "#4A6078", fade * .5), r=14); rect(c, -340, -66, 250, 132, yo, r=50)
    c.drawPath(path('M', -170, -66, 'C', -60, -112, 60, -110, 140, -70, 'L', 160, 66, 'C', 60, 100, -90, 96, -170, 66, close=True), fill(yo))
    for i in range(4): an = .42 + .10 * i; bx, by = 104 - 6 * i, -52 + 36 * i; c.drawPath(path('M', bx, by, 'Q', bx + 96, by + 4, bx + 118, by + 92 - 6 * i), stroke(mix(yo, INK, .035 * i), 42))
    line(c, -60, 56, 40, 132, mix(yo, INK, .08), 44); c.restore(); c.restore()
    glow(c, 960, 600, 620, WARM, .20 * (1 - .4 * fade)); ring(c, 960, 210, 96, lit=n, color=AMBER, a=.95 * ease(T.w("h5", "twentynine"), -1.4, -.2) * (1 - ease(T.t, T.d - 2.4, T.d - .6)), gl=.10)
