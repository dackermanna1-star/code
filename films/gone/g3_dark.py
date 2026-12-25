"""The first night: the power goes, and the stars come back."""
from kit import *

# ============================================================ the elevator
@scene(T.s("p1") - .5, T.s("p3") + .1, .8, .8)
def elevator(c, t):
    a, b = T.s("p1") - .5, T.s("p3") + .1; no = T.w("p1", "Don't") - .3; off = T.w("p2", "out") - .1; nb = T.w("p2", "nobody's") - .3; lit = 1 - S(t, off, off + .08) * (1 - 0) + .5 * (t > off + .16) * (t < off + .24); c.drawPaint(P((.022, .024, .030)))
    z = lerp(1.0, 1.10, smooth(seg(t, a, b))); fl, n = 190, 7; y1 = 940; sx, bx = 1140, 640; ride = smoother(seg(t, no + .8, off + .05)); ly = 3.42 * ride; cam = 205 * ly * .62
    with xf(c, W / 2, H / 2, z, 0, px=W / 2, py=H / 2):
        c.save(); c.translate(0, cam); wall = (.060, .064, .076)
        c.drawRect(skia.Rect.MakeLTRB(bx - 330, y1 - n * fl, sx + 330, y1 + 6), P(wall))
        for i in range(n):
            yy = y1 - i * fl; g = lit * (.75 + .25 * h1(i, 3)); c.drawRect(skia.Rect.MakeLTRB(bx - 300, yy - fl + 14, sx - 96, yy - 6), P(shader=lgrad((0, yy - fl), (0, yy), [mix((.035, .037, .045), (.36, .27, .17), g), mix((.028, .030, .037), (.20, .145, .10), g)]))); c.drawRect(skia.Rect.MakeLTRB(sx + 96, yy - fl + 14, sx + 300, yy - 6), P(mix((.030, .032, .040), (.17, .13, .10), g)))
            for q in (0, 1):                                    # the stairs
                x0, x1 = (bx - 250, bx - 30); 
                for s in range(8):
                    u = s / 8; X = lerp(x0, x1, u) if q == 0 else lerp(x1, x0, u); Y = yy - 6 - (q + u) * fl / 2; c.drawRect(skia.Rect.MakeXYWH(min(X, X + (x1 - x0) / 8 * (1 if q == 0 else -1)), Y - fl / 16, 28, 5), P(mix((.09, .10, .12), (.62, .50, .36), g * .8)))
            if i < n - 1 or True: text(c, str(i) if i else "G", sx + 140, yy - fl / 2 + 10, 26, 300, INK, .30)
            c.drawRect(skia.Rect.MakeLTRB(sx - 96, yy - 6, sx + 96, yy + 14), P(wall)) if False else None
        c.drawRect(skia.Rect.MakeLTRB(sx - 80, y1 - n * fl, sx + 80, y1), P((.016, .018, .023)))
        for i in range(n): yy = y1 - i * fl; c.drawRect(skia.Rect.MakeLTRB(sx - 96, yy - 6, sx - 80, yy + 14), P(mix(wall, INK, .12))); c.drawRect(skia.Rect.MakeLTRB(sx + 80, yy - 6, sx + 96, yy + 14), P(mix(wall, INK, .12))); line(c, sx - 88, yy - 8, sx - 88, yy - 134, INK, .28, 5)
        Y = y1 - ly * fl - 6; line(c, sx - 6, y1 - n * fl, sx - 6, Y - 150, INK, .40, 1.6); line(c, sx + 6, y1 - n * fl, sx + 6, Y - 150, INK, .40, 1.6); c.drawRect(skia.Rect.MakeLTRB(sx - 72, Y - 150, sx + 72, Y), P(shader=lgrad((0, Y - 150), (0, Y), [mix((.040, .042, .050), (1, .84, .58), lit), mix((.030, .032, .038), (.62, .44, .26), lit)]))); c.drawRect(skia.Rect.MakeLTRB(sx - 72, Y - 150, sx + 72, Y), P(INK, .55, 2.5)); 
        gh = S(t, no + .3, no + .8); ghost(c, sx, Y - 3, 132, .95 * gh, col=INK, who="you", pose="stand"); glow(c, sx, Y - 80, 300, GOLD, .28 * lit)
        if t > nb:
            for i in range(3): u = ((t - nb) * .5 + i / 3) % 1; circle(c, sx, Y - 70, 70 + 190 * u, INK, .35 * (1 - u), 1.6)
        gx = 905; person(c, gx, y1 - 6, 132, (.05, .05, .06), pose="stand", face=1 if t < no + .4 else -1, light=(gx + 30, y1 - 150, 400, .5 * lit)) if t < no + 1.1 else None
        if t >= no + 1.1:                                             # you take the stairs
            w = 118 * (t - no - 1.1); xs = gx - w; T0 = (gx - (bx - 30)) / 118 + no + 1.1
            if t < T0: person(c, xs, y1 - 6, 132, (.05, .05, .06), pose="walk", ph=gait(w, 132), face=-1, light=(xs, y1 - 160, 400, .5 * lit))
            else:
                p_ = (t - T0) / 1.15; half = int(p_); u = p_ - half; r_ = half % 2 == 1; X = lerp(bx - 30, bx - 250, u) if r_ else lerp(bx - 250, bx - 30, u); X = lerp(bx - 30, bx - 250, u) if half % 2 == 0 else lerp(bx - 250, bx - 30, u); person(c, X, y1 - 10 - (half + u) * fl / 2, 132, (.05, .05, .06), pose="walk", ph=gait((t - T0) * 100, 132), face=-1 if half % 2 == 0 else 1, light=(X, y1 - 300 - (half + u) * fl / 2, 400, .5 * lit)); tk = 1 - lit; fx = X + (46 if half % 2 else -46); fy = y1 - 88 - (half + u) * fl / 2; glow(c, fx, fy, 230, (1, .9, .7), .55 * tk); circle(c, fx, fy, 4, (1, .95, .8), tk)
        c.restore()
    k = pulse(t, no, no + 2.6, .4, .6); label(c, "take the stairs", 160, 1000, t, no + 1.5, off - .2, 19, EMBER, .95)

# ============================================================ the balance
@scene(T.s("p3") - .5, T.w("p4", "The") + .1, .8, .7)
def balance(c, t):
    a, b = T.s("p3") - .5, T.w("p4", "The") + .1; backdrop(c, .8); k = outc(seg(t, a + .1, a + 1.5)); wo = T.s("p4") - .1; tip = .055 * math.sin(t * .9) + .035 * math.sin(t * 2.1 + 1) if t < wo else 0; u = seg(t, wo, b); ang = tip * (1 - S(t, wo, wo + .3)) + .42 * inc(u) ** .7 + .05 * math.sin(t * 3) * S(t, wo, wo + .3); cx, cy, L_ = W / 2, 330, 560
    qr = T.w("p3", "people") - .5; pe = S(t, qr, qr + .9)
    with xf(c, W / 2, H / 2, lerp(1.05, 1, k), 0, px=W / 2, py=H / 2), layer(c, k):
        c.drawPath(poly([(cx, cy), (cx - 36, cy + 78), (cx + 36, cy + 78)], True), P(INK, .9)); ca, sa = math.cos(ang), math.sin(ang); line(c, cx - L_ * ca, cy - L_ * sa, cx + L_ * ca, cy + L_ * sa, INK, 1, 5)
        for s, nm, col in ((-1, "in", GOLD), (1, "out", COLD)):
            x, y = cx + s * L_ * ca * .86, cy + s * L_ * sa * .86; 
            line(c, x, y, x - 60, y + 86, INK, .5, 1.6); line(c, x, y, x + 60, y + 86, INK, .5, 1.6); c.drawRect(skia.Rect.MakeXYWH(x - 84, y + 86, 168, 5), P(INK, .9)); h_ = 92 + 26 * (tip * 6 * -s)
            for i in range(12): e = h_ * (.55 + .45 * h1(i, s, int(t * 2 + h1(i))) ); c.drawRect(skia.Rect.MakeXYWH(x - 76 + i * 13, y + 84 - e * .8, 9, e * .8), P(col, .92))
            label(c, "power " + nm, x, cy - 250 + 0 * y, t, a + .8 + (s > 0) * .5, 1e9, 20, col, .95)
        hz = 50 - 1.2 * ang * (1 if t < wo else 2.6); text(c, f"{hz:.2f}", cx, cy - 96, 88, 200, mix(INK, EMBER, S(t, wo, wo + .6)), k); text(c, "Hz", cx + 150, cy - 96, 28, 400, INK, .7 * k, "l")
        # the control room
        for i in range(5): x = cx - 560 + i * 224; c.drawRoundRect(skia.Rect.MakeXYWH(x, 600, 216, 130), 4, 4, P((.075, .095, .115), pe)); q = [(x + 12 + j * 7.4, 672 - 34 * float(tremor(np.array([t * .8 + j * .07 + i * 9]))[0]) - (40 * u * j / 26 if t > wo else 0) * (-1 if i % 2 else 1)) for j in range(27)]; c.save(); c.clipRect(skia.Rect.MakeXYWH(x, 600, 216, 130)); c.drawPath(poly(q), P(mix(COLD, EMBER, S(t, wo + .3 * i, wo + .3 * i + .4)), .9 * pe, 2)); c.restore()
        glow(c, cx, 700, 760, (.35, .55, .65), .20 * pe)
        for i in range(4):
            x = cx - 390 + i * 260; go = wo + .10 * i; al = pe * (1 - S(t, go, go + .3))
            if al > .01: person(c, x, 984, 236, (.06, .07, .085), al, pose="stand", who=("mman", "mwoman")[i % 2], turn=.0 + 1.35, top=(.17, .20, .24), hem=.9, rim=((.6, .8, .9), .5))
            if t > go: ghost(c, x, 984, 236, .6 * S(t, go, go + .4), who=("mman", "mwoman")[i % 2])
            c.drawRect(skia.Rect.MakeXYWH(x - 96, 888, 192, 8), P((.24, .27, .30), pe)); c.drawRect(skia.Rect.MakeXYWH(x - 88, 896, 7, 84), P((.17, .19, .22), pe)); c.drawRect(skia.Rect.MakeXYWH(x + 81, 896, 7, 84), P((.17, .19, .22), pe)); c.drawRoundRect(skia.Rect.MakeXYWH(x - 30, 846, 74, 40), 3, 3, P((.13, .18, .21), pe))

# ============================================================ the grid fails
def _grid():
    r = np.random.default_rng(5); lo0, lo1, la0, la1 = -11, 31, 36, 60; s = (NLON > lo0) & (NLON < lo1) & (NLAT > la0) & (NLAT < la1) & (NPOP > 90000); i = np.nonzero(s)[0]; i = i[np.argsort(-NPOP[i])]; keep = []
    for j in i:
        if all(math.hypot((NLON[j] - NLON[k]) * .64, NLAT[j] - NLAT[k]) > 1.15 for k in keep): keep.append(j)
    P0 = [(float(NLON[j]), float(NLAT[j]), 0) for j in keep[:150]]; N_ = [(float(x), float(y)) for x, y in NPP if lo0 < x < lo1 and la0 < y < la1]; nn = []
    for x, y in N_:
        if all(math.hypot((x - k[0]) * .64, y - k[1]) > .7 for k in nn): nn.append((x, y, 1))
    n = np.array(P0 + nn); D = np.hypot((n[:, None, 0] - n[None, :, 0]) * .64, n[:, None, 1] - n[None, :, 1]); E_ = set()
    for i in range(len(n)): [E_.add((min(i, int(j)), max(i, int(j)))) for j in np.argsort(D[i])[1:4] if D[i, int(j)] < 5]
    adj = {}; [(adj.setdefault(a, []).append(b), adj.setdefault(b, []).append(a)) for a, b in E_]; src = int(np.argmin(np.hypot(n[:, 0] - 8, n[:, 1] - 50.5))); d = np.full(len(n), 99.); d[src] = 0; q = [src]
    while q:
        q.sort(key=lambda k: d[k]); u = q.pop(0)
        for v in adj.get(u, []):
            w = d[u] + .6 + .8 * r.random()
            if w < d[v]: d[v] = w; q.append(v)
    d[d > 90] = d[d < 90].max(); return dict(n=n, e=np.array(sorted(E_)), d=d / d.max())
_GR = cached("gone_grid2", lambda: (lambda g: np.array([g["n"], g["e"], g["d"]], dtype=object))(_grid())) if False else _grid()
@scene(T.w("p4", "The") - .6, T.s("p5") + .1, .7, .7)
def trips(c, t):
    a, b = T.w("p4", "The") - .6, T.s("p5") + .1; c.drawRect(skia.Rect.MakeWH(W, H), P((.028, .034, .044))); go = a + .5; te = T.w("p4", "themselves") + .3; nu = T.w("p4", "nuclear") - .3; n, e, d = _GR["n"], _GR["e"], _GR["d"]; R, lo, la = lerp(2000, 2120, seg(t, a, b)), 9.5, 48.6; cx, cy = W / 2, H / 2 + 10
    x, y, z = geo.ortho(_EC[:, 0], _EC[:, 1], lo, la); px, py = cx + x * R, cy - y * R; path = skia.Path(); [path.addPoly([skia.Point(*v) for v in zip(px[s:q].tolist(), py[s:q].tolist())], True) for s, q in _ES if z[s:q].min() > .2]; path.setFillType(skia.PathFillType.kWinding); c.drawPath(path, P((.060, .069, .080))); c.drawPath(path, P((.30, .38, .43), .55, 1.1)); nx, ny, _ = geo.ortho(n[:, 0], n[:, 1], lo, la); nx, ny = cx + nx * R, cy - ny * R; ft = go + (te - go) * d; on = 1 - np.clip((t - ft) / .22, 0, 1); flash = np.exp(-np.maximum(0, t - ft) * 5) * (t > ft); p1, p2 = skia.Path(), skia.Path()
    for i, j in e: q = p1 if on[i] > .5 and on[j] > .5 else p2; q.moveTo(float(nx[i]), float(ny[i])); q.lineTo(float(nx[j]), float(ny[j]))
    c.drawPath(p2, P(INK, .10, 1.1)); c.drawPath(p1, P(GOLD, .42, 1.4)); m = 0
    for i, j in e:
        if on[i] > .5 and on[j] > .5 and h1(i, j) < .5: u = (t * .55 + h1(i, j, 2)) % 1; circle(c, lerp(nx[i], nx[j], u), lerp(ny[i], ny[j], u), 2.2, (1, .9, .7), .9 * math.sin(u * math.pi))
    al = S(t, nu, nu + .5)
    for i in range(len(n)):
        X, Y = float(nx[i]), float(ny[i])
        if n[i, 2]: s = 7.5; c.save(); c.translate(X, Y); c.rotate(45); c.drawRect(skia.Rect.MakeXYWH(-s, -s, 2 * s, 2 * s), P(mix(COLD, (1, .95, .8), on[i]), .35 + .65 * max(on[i], .55 * al))); c.restore(); circle(c, X, Y, 17, COLD, al * (.25 + .5 * (1 - on[i])), 1.6)
        else: circle(c, X, Y, 4.4, mix((.22, .24, .28), GOLD, on[i]), 1); glow(c, X, Y, 26, GOLD, .45 * on[i])
        if flash[i] > .02: circle(c, X, Y, 6 + 34 * (1 - flash[i]), EMBER, flash[i], 2)
    c.save(); c.translate(150, 948); c.rotate(45); c.drawRect(skia.Rect.MakeXYWH(-7, -7, 14, 14), P(COLD, al)); c.restore(); reveal(c, "nuclear plant, shutting down", 178, 957, t, nu, 1e9, 24, 400, INK, .85, "l"); circle(c, 150, 990, 5, GOLD, S(t, a + .4, a + .8)); reveal(c, "still running", 178, 999, t, a + .3, 1e9, 24, 400, INK, .85, "l")
def _eur():
    L = [np.asarray(r[0], float) for r in geo._polys("50m_land.json")]; out = []
    for l in L:
        if l[:, 0].max() < -26 or l[:, 0].min() > 48 or l[:, 1].max() < 28 or l[:, 1].min() > 68: continue
        if len(l) > 3000: l = np.stack([np.clip(l[:, 0], -30, 62), np.clip(l[:, 1], 8, 74)], 1); k = np.r_[True, np.any(np.abs(np.diff(l, axis=0)) > 1e-6, 1)]; l = l[k]
        out.append(l)
    return out
_el = _eur(); _EC = np.concatenate(_el); _ii = np.cumsum([0] + [len(l) for l in _el]); _ES = list(zip(_ii[:-1], _ii[1:]))

@scene(T.s("p5") - .4, T.s("p6") + .1, .8, .7)
def guess(c, t):
    a, b = T.s("p5") - .4, T.s("p6") + .1; backdrop(c, .8); q = T.w("p5", "best") - .5; f = T.w("p5", "few") - .3; d = T.w("p5", "day") - .5; cx, cy, R = W / 2, H / 2 + 6, 300
    for i in range(96): e = math.radians(-90 + i * 3.75); m = i % 4 == 0; k = S(t, a + .2 + i * .010, a + .7 + i * .010); hot = S(t, f + (i / 4 - 3) / 21 * (d + .5 - f), f + .2 + (i / 4 - 3) / 21 * (d + .5 - f)) if i >= 12 else 0; r1 = R + (26 if m else 14) + 16 * hot; c.drawLine(cx + R * math.cos(e), cy + R * math.sin(e), cx + r1 * math.cos(e), cy + r1 * math.sin(e), P(mix(INK, EMBER, hot), (.26 + .74 * hot) * k, 1.6 + 1.6 * hot))
    for h_ in (0, 6, 12, 18): e = math.radians(-90 + h_ * 15); text(c, f"{h_} h" if h_ else "24 h", cx + (R + 70) * math.cos(e), cy + (R + 70) * math.sin(e) + 8, 21, 400, INK, .55 * S(t, a + .6, a + 1.2))
    label(c, "never tested", cx, cy + 10, t, a + .3, q + .1, 26, INK, .85); reveal(c, "a few hours", cx, cy - 8, t, f, 1e9, 50, 300, INK); reveal(c, "to a day", cx, cy + 54, t, d, 1e9, 50, 300, EMBER)

# ============================================================ the blackout
_rg = np.random.default_rng(29); _ORD = _rg.permutation(len(NNAMES)) / len(NNAMES)
for i_, nm_ in enumerate(("ce", "east", "IN", "cn1", "GB", "west", "jpe", "BR", "ips", "TX")):
    if nm_ in NNAMES: _ORD[NNAMES.index(nm_)] = (.06, .30, .62, .46, .22, .78, .54, .70, .38, .9)[i_]
_cell = (np.floor(NLON / 3.2) * 37 + np.floor(NLAT / 2.4) * 911).astype(np.int64); _ch = np.modf(np.abs(np.sin(_cell * 12.9898) * 43758.5453))[0]; _OFF = np.clip(_ORD[NREG] * .84 + .16 * _ch, 0, 1)
_HYD = np.zeros(len(NLON), bool)
for lo_, la_, r_ in ((-19, 64.5, 4), (7, 61, 1.6), (15, 67, 2.4), (-72, 50.5, 1.8), (-54.6, -25.4, .9), (69, 38, 1.0), (169.5, -45.4, 1.2), (110.9, 30.8, .8), (-121.5, 47.9, .7), (91, 56, .8), (32.9, 24, .8), (28.8, -16.5, .8), (12.4, 46.6, .35), (-62.9, 7.8, .8)): _HYD |= np.hypot((NLON - lo_) * math.cos(math.radians(la_)), NLAT - la_) < r_
def darkness(t, t0, t1, hydro=1.0, late=None):
    off = t0 + (t1 - t0) * _OFF; x = np.clip((t - off) / .16, 0, 1); f = np.where((t > off - .5) & (t < off), .55 + .45 * np.sin(t * 47 + _ch * 60), 1); v = (1 - x) * f; return np.where(_HYD, np.maximum(v, hydro), v)
_HOM = (11.9, 46.75)
@scene(T.s("p6") - .5, T.w("p7", "So") + .2, .9, .9)
def blackout(c, t):
    a, b = T.s("p6") - .5, T.w("p7", "So") + .2; c.drawPaint(P((.010, .012, .017))); g0 = T.w("p6", "dark") - .3; g1 = T.s("p7") - .2; zz = smoother(seg(t, T.w("p7", "dams") - .4, b + .4)); rot = lerp(-28 + 9.5 * (t - a), _HOM[0], smoother(seg(t, T.s("p7") - 2.0, T.w("p7", "months") + .4))); tilt = lerp(26, _HOM[1], smoother(seg(t, T.s("p7") - 1.5, T.w("p7", "months") + .4))); R = lerp(470, 520, seg(t, a, g1)) * math.exp(3.0 * zz); cx, cy = W / 2, H / 2
    earth(c, cx, cy, R, rot, tilt, 1, .045); citylights(c, cx, cy, R, rot, tilt, darkness(t, g0, g1), 1.0, gain=1.15 + 2.6 * S(t, T.s("p7"), T.w("p7", "dams") + 1) * (1 - zz))
    if zz > .2: glow(c, cx, cy, 90, GOLD, .7 * S(zz, .2, 1)); circle(c, cx, cy, 4, (1, .9, .7), S(zz, .3, 1))

@scene(T.w("p7", "So") - .7, T.s("p8") + .1, .9, .9)
def town(c, t):
    """Every streetlight burning, and nobody there."""
    a, b = T.w("p7", "So") - .7, T.s("p8") + .1; k = seg(t, a, b); L = land(); p = PAL["night"]; z = lerp(1.0, 1.08, smooth(k)); r = np.random.default_rng(6)
    with xf(c, W / 2, 640, z, 0, px=W / 2, py=640):
        L.draw(c, p, cam=2450, hor=600, river=False, t=t, near=False, meadow=False, stars=lambda cc: night_sky(cc, 40, 40, 640, 150, 46.7, .25, .8, t, top=None))
        c.drawPath(poly([(560, 420), (1400, 420), (1290, 720), (670, 720)], True), P(shader=lgrad((0, 420), (0, 720), [(.105, .125, .155), (.045, .055, .072)]))); [line(c, 575 + i * 7, 440 + i * 40, 1385 - i * 7, 440 + i * 40, (0, 0, 0), .22, 2) for i in range(7)]; c.drawRect(skia.Rect.MakeLTRB(548, 408, 1412, 424), P((.14, .165, .20))); [glow(c, 600 + i * 128, 402, 46, GOLD, .8) or circle(c, 600 + i * 128, 404, 3.4, (1, .9, .7)) for i in range(7)]
        for i in range(3): x = 850 + i * 130; c.drawPath(poly([(x - 12, 612), (x + 12, 612), (x + 26, 724), (x - 26, 724)], True), P(shader=lgrad((0, 612), (0, 724), [((.75, .85, .92), .55), ((.75, .85, .92), .15)]))); [circle(c, x + 40 * (h1(i, j, int(t * 12)) - .5), 716 - 18 * h1(j, i, int(t * 12)), 2 + 5 * h1(j, i), (.8, .88, .95), .22) for j in range(12)]
        c.drawPath(smooth_path([(-80, 770), (300, 728), (960, 716), (1600, 726), (2000, 764), (2000, 1300), (-80, 1300)], True), P((.018, .023, .032)))
        for i in range(24):
            x = -40 + i * 86 + r.uniform(-18, 18); w, h = r.uniform(54, 88), r.uniform(40, 74); y = 790 + 26 * abs(x - 960) / 960 + r.uniform(-8, 10); col = mix((.035, .042, .056), (.11, .085, .065), .45 + .3 * r.random()); c.drawRect(skia.Rect.MakeXYWH(x, y - h, w, h), P(col)); c.drawPath(poly([(x - 7, y - h), (x + w / 2, y - h - w * .42), (x + w + 7, y - h)], True), P(mix(col, (0, 0, 0), .45))); [c.drawRect(skia.Rect.MakeXYWH(x + 10 + j * 24, y - h + 14, 11, 14), P((.022, .026, .034))) for j in range(int(w // 27))]
        c.drawPath(poly([(-100, 1300), (600, 806), (1320, 806), (2020, 1300)], True), P(shader=lgrad((0, 806), (0, 1120), [(.060, .058, .060), (.028, .030, .037)]))); [c.drawPath(poly([(960 - 4 * s0, 806 + 300 * s0 ** 1.6), (960 + 4 * s0, 806 + 300 * s0 ** 1.6), (960 + 4.6 * s1, 806 + 300 * s1 ** 1.6), (960 - 4.6 * s1, 806 + 300 * s1 ** 1.6)], True), P((.55, .52, .46), .35)) for s0, s1 in ((q / 9, q / 9 + .055) for q in range(1, 12))]
        for i in range(8, 0, -1):
            u = (i / 8); s = (1 - u) ** 1.35 * .95 + .07
            for sd in (-1, 1): lamp(c, 960 + sd * lerp(250, 1160, (1 - u) ** 1.35), 806 + 330 * (1 - u) ** 1.5, 0, (0, 0, 0), 0) if False else streetlamp(c, 960 + sd * lerp(352, 1010, (1 - u) ** 1.35), 808 + 270 * (1 - u) ** 1.5, 330 * s, -sd)
        for i in range(70): u = (h1(i, 1) + t * (.012 + .02 * h1(i, 2))) % 1; circle(c, (h1(i, 3) * W + 30 * math.sin(t * .5 + i)) % W, 500 + 620 * u, 1.2 + 1.2 * h1(i, 5), (1, .92, .80), .34)
def streetlamp(c, x, y, h, sd):
    c.drawRect(skia.Rect.MakeXYWH(x - h * .010, y - h, h * .020, h), P((.10, .11, .13))); hx = x + sd * h * .20; c.drawLine(x, y - h + 1, hx, y - h * 1.03, P((.10, .11, .13), 1, h * .016)); glow(c, hx, y - h * 1.01, h * .62, (1, .72, .40), .62); circle(c, hx, y - h * 1.02, h * .020, (1, .93, .78)); c.drawPath(poly([(hx - h * .03, y - h), (hx + h * .03, y - h), (hx + h * .40, y + h * .02), (hx - h * .40, y + h * .02)], True), P(shader=lgrad((0, y - h), (0, y), [((1, .70, .38), .20), ((1, .70, .38), .03)]))); c.drawOval(skia.Rect.MakeLTRB(hx - h * .5, y - h * .05, hx + h * .5, y + h * .12), P(shader=rgrad((hx, y + h * .03), h * .5, [((1, .70, .38), .42), ((1, .70, .38), 0)])))

# ============================================================ the stars
def darkcity(c, col, y=880, seed=3, cam=0, hmax=1.0, lit=0.0, sc=1.0):
    r = np.random.default_rng(seed); x = -260 - cam
    while x < W + 200:
        w, h = r.uniform(70, 210) * sc, r.uniform(90, 430) * hmax * sc; c.drawRect(skia.Rect.MakeXYWH(x, y - h, w + 1, h + 500), P(col))
        if r.random() < .35: c.drawRect(skia.Rect.MakeXYWH(x + w * .4, y - h - 40 * sc, 4, 42 * sc), P(col))
        sd = int(r.integers(1e6))
        if lit > .01:
            pa = skia.Path()
            for i in range(int((w - 14) // 20)):
                for j in range(int((h - 20) // 28)):
                    if h1(i, j, sd % 97) < .5 and h1(j, i, sd % 89) < lit: pa.addRect(skia.Rect.MakeXYWH(x + 10 + i * 20, y - h + 14 + j * 28, 8, 12))
            c.drawPath(pa, P(GOLD, .8))
        x += w + r.uniform(-10, 14)
@scene(T.s("p8") - .5, T.s("p9") + .2, 1.1, 1.0)
def stars_back(c, t):
    a, b = T.s("p8") - .5, T.s("p9") + .2; ab = T.w("p8", "above") - .4; st = T.w("p8", "there") - .3; em = S(t, ab, st + 1.8); up = smoother(seg(t, ab, st + 1.6)); hor = lerp(640, 900, up); f = 640; v = night_sky(c, 288 + .5 * (t - a), math.degrees(2 * math.atan((hor - H / 2) / (2 * f))), f, 190, 42, S(t, st - .4, st + 2.2) * .95, 1, t, 6.5, lerp(.05, 1, em), gain=1.12); c.drawRect(skia.Rect.MakeWH(W, H), P(shader=lgrad((0, hor - 420), (0, hor), [((.20, .13, .08), 0), ((.24, .15, .09), .32 * (1 - em))])))
    darkcity(c, (.016, .021, .030), hor + 40, 5, 40, .40); darkcity(c, (.010, .013, .019), hor + 150, 8, 10, .46); ry = hor + 60; c.drawRect(skia.Rect.MakeLTRB(500, ry, 1420, H + 400), P((.004, .005, .008))); c.drawRect(skia.Rect.MakeLTRB(492, ry - 12, 1428, ry + 4), P((.012, .015, .021))); c.drawRect(skia.Rect.MakeXYWH(1210, ry - 74, 110, 66), P((.004, .005, .008))); person(c, 900, ry - 11, 232, (.012, .014, .020), top=mix(EMBER, (0, 0, 0), .35), rim=((.55, .66, .85), .30), gaze=.42 * S(t, ab + .3, st))

@scene(T.s("p9") - .4, T.w("p10", "Milky") - .2, 1.0, .6)
def la1994(c, t):
    a, b = T.s("p9") - .4, T.w("p10", "Milky") - .2; cut = T.w("p9", "cut") - .1; pe = T.w("p9", "called") - .5; dark = S(t, cut, cut + .3); hor = 720; sh = (math.sin(t * 38) * 5 + math.sin(t * 61) * 3) * S(t, cut - 1.1, cut - .7) * (1 - S(t, cut + .8, cut + 1.6)); c.save(); c.translate(sh, sh * .4)
    mw(c, t, hor, S(t, cut + .6, cut + 3.0) * .55, dark); c.drawRect(skia.Rect.MakeLTRB(-60, 0, W + 60, hor), P(shader=lgrad((0, 0), (0, hor), [((.26, .16, .10), .30 * (1 - dark)), ((.62, .36, .18), .62 * (1 - dark))]))); basin(c, t, hor, 1 - dark)
    c.restore(); label(c, "Los Angeles · 17 January 1994 · 4:31", W / 2, 1020, t, a + .5, b - .3, 18, INK, .85); x, y = 480, 356
    if t > pe: k = S(t, pe, pe + .4); reveal(c, "a strange, silver cloud", W / 2, 210, t, T.w("p9", "strange") - .4, b - .1, 46, 300, INK, .95); [c.drawRect(skia.Rect.MakeXYWH(W / 2 - 150 + i * 7, 270 - (4 + 22 * abs(float(tremor(np.array([t * .6 + i * .11]))[0])) * 1.6), 3, 2 * (4 + 22 * abs(float(tremor(np.array([t * .6 + i * .11]))[0])) * 1.6)), P(EMBER, .8 * k)) for i in range(44)]
def mw(c, t, hor, k, em, gain=1.1, f=600): f = f; return night_sky(c, _LSTLA + .3 * (t % 100), math.degrees(2 * math.atan((hor - H / 2) / (2 * f))), f, 84, 34.05, k, .3 + .7 * em, t, 6.5, lerp(.1, 1, em), gain=gain)
_d = 2449370.0215 - 2451545.0; _LSTLA = ((18.697374558 + 24.06570982441908 * _d) % 24) * 15 - 118.24
def basin(c, t, hor, lit):
    q = [(-80, hor - 20), (180, hor - 74), (420, hor - 40), (760, hor - 100), (1040, hor - 60), (1330, hor - 120), (1660, hor - 58), (2000, hor - 90), (2000, 1300), (-80, 1300)]; c.drawPath(smooth_path(q, True), P(mix((.012, .015, .021), (.12, .08, .06), lit * .7))); darkcity(c, mix((.009, .011, .016), (.07, .05, .045), lit), hor + 16, 11, 0, .34, lit * .8, .8); c.drawRect(skia.Rect.MakeLTRB(-60, hor + 10, W + 60, 1300), P(mix((.007, .009, .013), (.05, .036, .03), lit)))
    if lit > .01:
        r = np.random.default_rng(4); n = 1500; u = r.random(n) ** 1.7; y = hor + 14 + 330 * u; x = W / 2 + (r.uniform(-1, 1, n)) * (900 + 700 * u); x = np.where(r.random(n) < .5, np.round(x / 46) * 46 + (x - W / 2) * 0, x); [dots(c, np.stack([x[s], y[s]], 1), 1.0 + .9 * i, (1, .74 + .08 * i, .42 + .12 * i), .75 * lit) for i, s in enumerate((u < .2, (u >= .2) & (u < .55), u >= .55))]
    for x, h, s in ((210, 480, 1), (330, 390, 2), (1610, 520, 3), (1760, 420, 4)): palm(c, x, 1100, h, s, t)
def palm(c, x, y, h, s, t, col=(.004, .005, .008)):
    b = 26 * (h1(s, 2) - .5); c.drawPath(smooth_path([(x, y), (x + b * .4, y - h * .5), (x + b, y - h)]), P(col, 1, 8)); X, Y = x + b, y - h
    for i in range(15):
        e = math.radians(-205 + i * 230 / 14) + .05 * math.sin(t * 1.1 + i + s); L_ = 92 * (.85 + .3 * h1(s, i)); q = [(X, Y), (X + math.cos(e) * L_ * .5, Y + math.sin(e) * L_ * .5 - 8), (X + math.cos(e) * L_, Y + math.sin(e) * L_ + 30)]; c.drawPath(smooth_path(q), P(col, 1, 5)); [c.drawLine(lerp(q[0][0], q[2][0], u), lerp(q[0][1], q[2][1], u) - 12 * math.sin(u * math.pi), lerp(q[0][0], q[2][0], u) + 3 * math.cos(e), lerp(q[0][1], q[2][1], u) + 20, P(col, 1, 3)) for u in (.35, .5, .65, .8, .95)]
@scene(T.w("p10", "Milky") - .75, T.e("p10") + 2.6, .6, 1.1)
def milkyway(c, t):
    a, b = T.w("p10", "Milky") - .75, T.e("p10") + 2.6; k = outc(seg(t, a, b)); hor = lerp(760, 1010, k); mw(c, t, hor, S(t, a, a + 1.4), 1, 1.35, 620); basin(c, t, hor, 0); y = 1090; [person(c, x, y + 30, h_, (.004, .005, .008), top=(.006, .008, .012), who=w, face=f, gaze=.45, rim=((.55, .66, .85), .15)) for x, h_, w, f in ((720, 350, "mman", 1), (872, 330, "mwoman", 1), (985, 214, "child", 1), (1300, 340, "mwoman", -1))]
@scene(T.e("p10") + 2.1, T.s("w1") - .2, .6, .6)
def card_week(c, t): t0 = T.e("p10") + 2.2; card(c, t, t0, T.s("w1") - .2, "THE FIRST WEEK", flat(.022), (0, .58, 1.16, 1.74, 2.6, 3.2))
