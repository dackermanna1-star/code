"""IRT rolling stock. Car frame: x forward, y=0 platform level, z right-hand side... centre at origin.
aux codes: 1/2 door leaf on +z side sliding -x/+x, 3/4 same on -z side, 5/6 front (+x) headlight/tail, 7/8 rear (-x) headlight/tail."""
import json, math, numpy as np
from geo import *
W, HL, FLO, EAVE = 1.31, 7.70, .02, 1.98; DOORS = (-5.05, 0., 5.05); DW = .635
ROOF = [(1.31, 1.98), (1.285, 2.10), (1.22, 2.21), (1.10, 2.31), (.92, 2.385), (.65, 2.44), (.33, 2.475), (0, 2.485)]
def car(kind, tex, cab=(True, True)):
    """kind 'A' = R62A, 'B' = R142/R188"""
    g = Geo(json.load(open(f'{tex}/signs.json')), json.load(open(f'{tex}/decals.json'))); g.page = 'V'; g.S = 1024; g.dens = 22; rng = np.random.default_rng(5); g.chunk = 'body'; A_ = kind == 'A'; X, Y, Z = np.eye(3); I4 = np.eye(4)
    ST = (1., 1., 1.) if A_ else (1.12, 1.12, 1.13); WALLC = HEX('#cfc3a4') if A_ else HEX('#dfe0de'); st = lambda k=1.: tuple(min(1, x * k * .88) for x in ST)
    def ring(c, w, h, rad, pad, n, u, mat, tint, dens=None, aux=0, z=0., depth=0., ps=None):
        """flat gasket: outer rectangle, inner rounded rectangle; u = right axis; n normal"""
        c, n, u = (np.asarray(v, float) for v in (c, n, u)); inn, out = [], []
        for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for a in np.linspace(a0, a0 + 90, 6): inn.append((cx * (w / 2 - rad) + rad * math.cos(math.radians(a)), cy * (h / 2 - rad) + rad * math.sin(math.radians(a)))); out.append((cx * (w / 2 + pad), cy * (h / 2 + pad)))
        inn.append(inn[0]); out.append(out[0]); P = np.array([[c + u * x + Y * y for x, y in out], [c + u * x + Y * y - n * depth for x, y in inn]]); cr = np.cross(P[1, 3] - P[0, 3], P[0, 4] - P[0, 2] if np.ptp(P[0, 2:5], 0).max() > 1e-6 else P[1, 4] - P[1, 2])
        if cr @ n < 0: P = P[:, ::-1]
        g.patch(P, n, (2 * (w + h), pad + rad * .3), mat, tint, aux=aux, dens=dens or 8, uvo=(0, 0)); return P[1]
    def glass(c, w, h, n, u, aux=0, tint=(.10, .115, .11), scr=None):
        c, n, u = (np.asarray(v, float) for v in (c, n, u)); ch = g.chunk; g.chunk = 'glass'; g.quad(c - u * w / 2 + Y * h / 2, u * w, -Y * h, 'plastic', tint, dens=5, aux=aux); pid = g.last
        if scr: g.chunk = 'dec'; q = g.decals[scr]; k = min(w * .9, h * 1.6) / 2; g.quad(c + n * .003 - u * k + Y * k * .5, u * k * 2, -Y * k, 'decal', (1, 1, 1), 0, aux, uv=[x * 8 for x in q['u']], lm=(pid, np.array([[[.2, .3], [.8, .3]], [[.2, .7], [.8, .7]]])), layer=DECAL + q['p'])
        g.chunk = ch
    def face(name, c, r, h, **k): q = g.signs[name]; w = h * q['w'] / q['h']; c = np.asarray(c, float); r = np.asarray(r, float); return g.sign(name, c - r * w / 2 + Y * h / 2, r * w, -Y * h, **k)
    WIN = [(-2.525, 1.50, .86), (2.525, 1.50, .86)]; ENDW = [(-6.62, .62, .86), (6.62, .62, .86)]; WY = 1.27
    # ---------------------------------------------------------------- both sides (mirrored; text goes on separately)
    for sg in (1, -1):
        g.tf = np.diag([1, 1, sg, 1.]); ac = (0, 1, 2) if sg > 0 else (0, 3, 4)
        holes = [(d - DW - .02, d + DW + .02, FLO, 1.93) for d in DOORS] + [(x - w / 2 - .05, x + w / 2 + .05, WY - h / 2 - .05, WY + h / 2 + .05) for x, w, h in WIN + ENDW]
        for a, b, c, d in g.rects(-HL, HL, -.10, EAVE, holes): g.quad((a, d, W), (b - a, 0, 0), (0, c - d, 0), 'body', st(), dens=24)
        for a, b, c, d in g.rects(-HL + .1, HL - .1, FLO, 1.90, holes): 
            door = any(abs((a + b) / 2 - q) < DW + .32 for q in DOORS) and b - a < 1.6; g.quad((b, d, W - .075), (a - b, 0, 0), (0, c - d, 0), 'body' if door and A_ else 'plastic', st(.95) if door and A_ else WALLC, dens=20)
        g.box((-HL, -.24, W - .05), (HL, -.10, W - .012), 'body', st(.8), skip='Yz', dens=14); g.box((-HL, 1.945, W), (HL, 1.975, W + .02), 'rail', st(.9), skip='z', dens=10)          # drip rail
        if A_:                                                                          # R62A beltline creases
            for yy in (.33, .40, .47): g.extrude([(W + .000, yy + .016), (W + .010, yy + .006), (W + .010, yy - .006), (W, yy - .016)], -HL, HL, 'body', st(1.02), closed=False, dens=8)
        for (x, w, h) in WIN + ENDW:
            ring((x, WY, W + .003), w, h, .09, .055, Z, X, 'plastic' if A_ else 'body', HEX('#1c1c1c') if A_ else st(.9)); ring((x, WY, W - .078), w, h, .09, .055, -Z, X, 'plastic', tuple(c * .92 for c in WALLC), depth=.035); glass((x, WY, W - .02), w, h, Z, X, scr=f'scr{int(x > 0)}' if (x + sg) % 2 < 1.6 else None)
            if w > 1: g.box((x - w / 2, WY + h / 2 - .245, W - .045), (x + w / 2, WY + h / 2 - .215, W - .02), 'rail' if not A_ else 'plastic', st(.8) if not A_ else HEX('#2a2a2a'), dens=8)
        for di, d in enumerate(DOORS):
            for q in (-1, 1): e = d + q * (DW + .02); (g.quad((e, 1.93, W), (0, 0, -.075), (0, -1.91, 0), 'body', st(.75), dens=9) if q < 0 else g.quad((e, 1.93, W - .075), (0, 0, .075), (0, -1.91, 0), 'body', st(.75), dens=9))
            g.quad((d - DW - .02, 1.93, W - .075), (2 * DW + .04, 0, 0), (0, 0, .075), 'body', st(.6), dens=6) if False else g.quad((d - DW - .02, 1.93, W), (2 * DW + .04, 0, 0), (0, 0, -.075), 'body', st(.6), dens=6)
            g.box((d - DW, FLO - .03, W - .09), (d + DW, FLO + .004, W + .025), 'rail', st(.75), dens=12, skip='y')
            for q in (-1, 1):                                                          # leaves
                ax = ac[1 if q < 0 else 2]; x0, x1 = (d - DW, d - .004) if q < 0 else (d + .004, d + DW); cx = (x0 + x1) / 2 + q * -.0; ww, wh, wy = .40, .92, 1.24; hb = [(cx - ww / 2 - .03, cx + ww / 2 + .03, wy - wh / 2 - .03, wy + wh / 2 + .03)]
                for a, b, c, e in g.rects(x0, x1, FLO + .005, 1.93, hb): g.quad((a, e, W - .022), (b - a, 0, 0), (0, c - e, 0), 'body', st(.97), aux=ax, dens=22); g.quad((b, e, W - .055), (a - b, 0, 0), (0, c - e, 0), 'body', st(.92), aux=ax, dens=20)
                ring((cx, wy, W - .021), ww, wh, .10, .032, Z, X, 'plastic', HEX('#161616'), aux=ax); ring((cx, wy, W - .056), ww, wh, .10, .032, -Z, X, 'plastic', HEX('#161616'), aux=ax); glass((cx, wy, W - .036), ww, wh, Z, X, aux=ax, scr=f'scr{(di + q) % 2}' if (di + q + sg) % 3 == 0 else None)
                e = d + q * .004; g.box((min(e, e - q * .014), FLO + .005, W - .06), (max(e, e - q * .014) + (0 if q < 0 else 0), 1.93, W - .018), 'plastic', HEX('#121212'), aux=ax, dens=5, skip='yY')
                g.quad((x0 if q > 0 else x0, .38, W - .0215), (x1 - x0, 0, 0), (0, -.02, 0), 'rail', st(.5), aux=ax, dens=4) if A_ else None
        # interior: ceiling cove, light diffuser, sloped ad band
        for prof, mat, c, e in (([(1.235, 1.90), (1.235, 1.93), (1.17, 1.985)], 'body', st(.8), 0), ([(1.17, 1.985), (.93, 2.12)], 'plastic', (.72, .70, .66), 0), ([(.93, 2.12), (.90, 2.10), (.72, 2.13), (.70, 2.165)], 'plastic', (1., .985, .93) if A_ else (.97, 1., .97), 9.), ([(.70, 2.165), (.42, 2.215), (0, 2.225)], 'body' if A_ else 'plastic', st(.85) if A_ else HEX('#aeb0ae'), 0)):
            k = len(g.parts)
            g.extrude(prof, -HL + .12, HL - .12, mat, c, closed=False, dens=9 if e else 16, emi=e, smooth=not e)
            for p in g.parts[k:]: q = p['P'][:, 0]; q[np.abs(q) > HL - .1201] = np.sign(q[np.abs(q) > HL - .1201]) * (HL - .095)    # tuck into the end walls; lightmap layout unchanged
        for x in np.arange(-6.6, 6.7, .55): g.box((x - .23, 2.196, .20), (x + .23, 2.215, .235), 'plastic', HEX('#1a1a1a'), skip='Y', dens=4)      # diffuser slots
        # benches
        spans = [(-4.22, -.83), (.83, 4.22)]; ends = [] 
        if not cab[0]: ends.append((5.9, 7.42))
        if not cab[1]: ends.append((-7.42, -5.9))
        for a, b in spans + ends:
            L = b - a
            if A_:
                n = int(round(L / .435)); p = L / n; pal = [HEX('#c9471c'), HEX('#c9471c'), HEX('#d98a22'), HEX('#d98a22'), HEX('#a62a20'), HEX('#a62a20'), HEX('#d98a22'), HEX('#d8a72a')]
                for i in range(n):
                    x = a + (i + .5) * p; prof = np.array([(1.215, .97), (1.20, .90), (1.175, .74), (1.145, .58), (1.10, .475), (1.02, .435), (.93, .43), (.83, .445), (.775, .455), (.755, .43)]); m = 7; u = np.linspace(-1, 1, m); P = np.zeros((len(prof), m, 3))
                    for j, (z, y) in enumerate(prof): bow = .035 if 1 < j < 8 else .012; P[j, :, 0] = x + u * p * .492 * (1 - (.10 * (1 - j / 2) if j < 2 else 0)); P[j, :, 1] = y + bow * np.abs(u) ** 3 * (1 if j > 3 else .2); P[j, :, 2] = z - bow * np.abs(u) ** 3 * (1 if j <= 4 else 0)
                    dx, dy = np.gradient(P, axis=1), np.gradient(P, axis=0); N = np.cross(dy, dx); P2 = P[:, ::-1]; N2 = np.cross(np.gradient(P2, axis=0), np.gradient(P2, axis=1)); g.patch(P2, N2, (p, 1.05), 'plastic', pal[(i + (a > 0) * 3) % 8], dens=26, uvo=(rng.uniform(0, 1), 0))
                g.box((a - .02, .27, .78), (b + .02, .425, 1.23), 'plastic', HEX('#c8bb9b'), skip='YZ', dens=12, bev=.01); g.quad((b, .97, 1.2345), (-L, 0, 0), (0, -.55, 0), 'plastic', HEX('#c8bb9b'), dens=5)
            else:
                prof = [(1.225, .99), (1.20, .97), (1.185, .86), (1.165, .70), (1.135, .55), (1.08, .475), (.99, .450), (.88, .452), (.80, .462), (.765, .448), (.755, .415), (.78, .385)][::1]; g.extrude(prof[::-1], a, b, 'plastic', HEX('#7f93c4'), closed=False, smooth=True, dens=20) if False else None
                P = np.array([[(b, y, z), ((a + b) / 2, y, z), (a, y, z)] for z, y in prof]); N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); g.patch(P, N, (L, 1.05), 'plastic', HEX('#7486bd'), dens=22, uvo=(0, 0)); [g.box((x - .002, .40, .752), (x + .002, .46, .80), 'plastic', HEX('#39415f'), dens=4) for x in np.linspace(a, b, 4)[1:-1]]
                for e, q in ((a, -1), (b, 1)): g.poly([(e, y, z) for z, y in prof] + [(e, .385, 1.0), (e, .40, 1.23)], (q, 0, 0), 'plastic', HEX('#6b7db4'), dens=10, apex=(e, .44, 1.16))
                g.box((a + .1, .18, .92), (b - .1, .40, 1.23), 'body', st(.7), skip='YZ', dens=10)
            # windscreens / grab bars at bench ends and overhead rail
            for e, q in ((a, -1), (b, 1)):
                if A_: g.tube([(e + q * .03, .33, 1.2), (e + q * .03, .33, .80), (e + q * .03, .36, .755), (e + q * .03, .42, .74), (e + q * .03, 1.2, .74), (e + q * .03, 2.10, .74)], .0165, 8, 'rail', dens=10); g.tube([(e + q * .03, .96, 1.22), (e + q * .03, .95, .98), (e + q * .03, .80, .82), (e + q * .03, .74, .75)], .0145, 8, 'rail', dens=10); g.lathe([(.017, 0), (.03, .05), (.045, .09)], (e + q * .03, 2.06, .74), 10, 'rail', dens=8)
                else:
                    g.tube([(e + q * .03, .33, .70), (e + q * .03, .55, .665), (e + q * .03, 1.1, .665), (e + q * .03, 1.62, .665), (e + q * .03, 1.86, .74), (e + q * .03, 2.13, .75)], .0165, 8, 'rail', dens=10)
                    for i in range(5): yy = .50 + i * .16; g.tube([(e + q * .03, yy, .67), (e + q * .03, yy + .0, .95), (e + q * .03, yy, 1.215)], .011, 6, 'rail', dens=7)
            if L > 2: zz = .74 if A_ else .72; g.tube([(a, 1.90, zz), (b, 1.90, zz)], .0165, 8, 'rail', dens=9); [g.tube([(x, 1.90, zz), (x, 2.14, zz)], .012, 6, 'rail', dens=6) for x in ((a + b) / 2,)]
        # map/ad panels beside the doors
        for d in DOORS:
            for q in (-1, 1):
                x = d + q * 1.0
                if abs(x) < 6.2: g.box((x - .29, .98, W - .082), (x + .29, 1.80, W - .074), 'rail', st(.85), skip='Z', dens=10)
        # underframe, trucks
        g.box((-HL + .3, -.42, .55), (HL - .3, -.24, 1.22), 'paint', HEX('#191817'), skip='Y', dens=6)
        for a, b, h in ((-3.1, -1.4, .42), (-1.1, .5, .50), (.8, 1.7, .36), (2.0, 3.2, .46)): g.box((a, -.42 - h, .62), (b, -.42, 1.20), 'paint', HEX('#1f1d1b'), skip='Yz', dens=6, bev=.01); [g.box((x, -.42 - h + .05, 1.20), (x + .02, -.46, 1.215), 'paint', HEX('#2a2724'), dens=3) for x in np.arange(a + .15, b - .05, .22)]
        for tx in (-5.1, 5.1):
            for q in (-1, 1): g.lathe([(.36, 0), (.385, .02), (.43, .035), (.43, .055), (.40, .06), (.33, .065), (.30, .10), (.12, .11), (.10, .16), (0, .17)], (tx + q * 1.02, -1.10 + .43 - .035, .66), 22, 'rust', (.8, .75, .7), axis='z', dens=8) if False else g.lathe([(.0, .0), (.40, .0), (.43, .012), (.43, .035), (.395, .04), (.395, .10), (.31, .10), (.28, .055), (.12, .05), (.10, .12), (0, .125)], (tx + q * 1.02, -1.10 + .395, .69), 22, 'rust', (.85, .8, .75), axis='z', dens=8); g.box((tx + q * 1.02 - .13, -.87, .84), (tx + q * 1.02 + .13, -.57, 1.0), 'rust', dens=6, bev=.02)
            g.box((tx - 1.22, -.72, .86), (tx + 1.22, -.56, .97), 'rust', (.9, .85, .8), dens=7, bev=.02); g.box((tx - .34, -.86, .84), (tx + .34, -.52, 1.0), 'rust', (.8, .75, .7), dens=7, bev=.02); [g.tube([(tx + q * .18, -.55, .92), (tx + q * .18, -.30, .92)], .085, 10, 'rust', dens=6) for q in (-1, 1)]
            g.box((tx - .55, -.93, 1.02), (tx + .55, -.87, 1.10), 'tie', dens=5); g.box((tx - .09, -.99, 1.08), (tx + .09, -.95, 1.34), 'rust', dens=5)      # contact shoe
    g.tf = I4
    # roof, floor
    P = [(-z, y) for z, y in ROOF] + [(z, y) for z, y in ROOF[-2::-1]]; g.extrude(P, -HL, HL, 'body', st(.72), closed=False, smooth=True, dens=16); [g.box((x - 1.35, 2.44, -.62), (x + 1.35, 2.53, .62), 'body', st(.6), skip='y', dens=8, bev=.03) for x in (-4.4, 4.4)]
    hx = [HL - 1.45 if cab[0] else HL - .1, -(HL - 1.45) if cab[1] else -(HL - .1)]; g.quad((hx[1], FLO, -W + .075), (hx[0] - hx[1], 0, 0), (0, 0, 2 * W - .15), 'rubber', dens=22); [g.quad((d - DW, FLO + .001, q * (W - .075) - (.0 if q < 0 else .0) - (.075 if q < 0 else 0)), (2 * DW, 0, 0), (0, 0, .075), 'rubber', dens=10) for d in DOORS for q in (-1, 1)]; g.quad((-HL, -.24, W - .05), (2 * HL, 0, 0), (0, 0, -2 * W + .1), 'paint', HEX('#191817'), dens=5)
    # centre poles
    for x in ((-5.05, -2.5, 0, 2.5, 5.05) if A_ else (-5.05, 0, 5.05)): g.tube([(x, FLO, 0), (x, 1.1, 0), (x, 2.22, 0)], .0165, 10, 'rail', dens=10); g.lathe([(.05, 0), (.045, .012), (.018, .02)], (x, FLO, 0), 12, 'rail', dens=7); g.lathe([(.017, 0), (.045, .025)], (x, 2.195, 0), 12, 'rail', dens=7); (g.tube([(x, .95, 0), (x, 1.75, 0)], .0185, 10, 'plastic', HEX('#d9a514'), dens=8, caps=True) if A_ and x in (-2.5, 2.5) else None)
    # interior text: ads, maps, stickers, numbers
    cc = [f'cc{i}' for i in range(1, 7)]; k = 0; sl = nrm(A(0, .135, -.24))
    for sg in (1, -1):
        r = X * -sg; dn = nrm(A(0, -.135, .24 * sg)); n = np.cross(dn, r)
        for x in (-6.3, -4.6, -3.4, -2.2, -1.0, 1.0, 2.2, 3.4, 4.6, 6.3):
            if abs(x) > 6 and cab[0 if x > 0 else 1]: continue
            nm = cc[(k * 5 + 1) % 6]; c = A(x, 2.055, sg * 1.047) + n * .006; g.sign(nm, c - r * .40 - dn * .133, r * .80, dn * .266, dens=12); k += 1
        for d in DOORS:
            for q in (-1, 1):
                x = d + q * 1.0
                if abs(x) < 6.2: nm = 'map' if (d == 0) else 'dc1' if q > 0 else 'rules'; h = {'map': .66, 'dc1': .5, 'rules': .62}[nm]; face(nm, (x, 1.39, sg * (W - .0835)), r, h, dens=14)
            face('strip', (d, 2.005 if A_ else 2.0, sg * (W - .125)), r, .001) if False else None
        for x in (-3.9, 3.9): face('prio', (x, 1.78, sg * (W - .0775)), r, .13, dens=8)
        for d in DOORS:
            for q in (-1, 1): ax = {(1, -1): 1, (1, 1): 2, (-1, -1): 3, (-1, 1): 4}[(sg, q)]; face('lean', (d + q * .32, .72, sg * (W - .0565)), r, .055, aux=ax, dens=8)
        if not A_: [face('strip', (x, 1.86, sg * (W - .079)), r, .16, dens=8, emi=.5) for x in (-2.525, 2.525)] if False else None
        ro = X * sg                                                                      # outside, reader faces the car
        face('num0' if A_ else 'num1', (sg * 6.0, 1.86, sg * (W + .002)), ro, .085, dens=8); face('num0' if A_ else 'num1', (sg * -6.0, .30, sg * (W + .002)), ro, .085, dens=8)
        if not A_: face('flag', (sg * -4.0 + .1, 1.55, sg * (W + .002)), ro, .19, dens=10)
        for nm, chk in ([('roll1u', 's1u'), ('roll1d', 's1d')] if A_ else [('led2u', 's2u'), ('led2d', 's2d'), ('led7q', 's7q'), ('led7h', 's7h')]):
            g.chunk = chk; [face(nm, (x, 1.592, sg * (W - .024)), ro, .17, emi=1.1 if A_ else 2.6, dens=6) for x in ((2.525 * sg,) if A_ else (-2.525, 2.525))]; [face(nm, (x, 1.592, sg * (W - .05)), -ro, .15, emi=.6, dens=6) for x in ((2.525 * sg,) if A_ else (-2.525, 2.525))]
        g.chunk = 'body'
        if not A_: g.box((HL - 1.0, .80, sg * (W + .0015)), (HL - .02, .86, sg * W), 'paint', HEX('#7a1f22'), skip='zy' if sg > 0 else 'Zy', dens=6) if cab[0] else None
    # ---------------------------------------------------------------- ends
    def end(q, is_cab):
        """q=+1 front (+x). built facing +x then mirrored by rotation for the rear so text stays readable"""
        g.tf = I4 if q > 0 else np.diag([-1, 1, -1, 1.]); x = HL; sh = [(z, y) for z, y in ROOF]; hd, tl = (5, 6) if q > 0 else (7, 8); SW = (-.98, 1.21, .50, .78); body = st(.95); 
        prof = [(-z, y) for z, y in sh] + [(z, y) for z, y in sh[-2::-1]]
        # end sheet: rectangular field with holes below y=1.98, fan above
        dz, wz = .37, .84; holes = [(-dz - .02, dz + .02, -.05, 1.92)] + ([(-wz - .29, -wz + .29, .85, 1.70), (wz - .29, wz + .29, .85, 1.70)] if is_cab else [(-wz - .16, -wz + .16, 1.0, 1.55), (wz - .16, wz + .16, 1.0, 1.55)]); mat, tn = ('body', body) if A_ or not is_cab else ('paint', HEX('#121213'))
        for a, b, c, d in g.rects(-W, W, -.10, EAVE, holes): g.quad((x, d, b), (0, 0, a - b), (0, c - d, 0), mat, tn, dens=22)
        g.poly([(x, y, z) for z, y in prof], (1, 0, 0), mat, tn, dens=20)
        if is_cab or A_:
            nose = [(0, 1.0), (.045, .975), (.075, .93), (.085, .88)]                   # rounded shoulder strip around the roof line
            for (o0, s0), (o1, s1) in zip(nose[:-1], nose[1:]):
                R = np.array([[(x + o0, 1.0 + (y - 1.0) * s0, z * s0) for z, y in prof], [(x + o1, 1.0 + (y - 1.0) * s1, z * s1) for z, y in prof]]); N = np.array([[nrm(A(.4 + o * 9, (y - 1.4), z * .7)) for z, y in prof] for o in (o0, o1)]); R, N = R[:, ::-1], N[:, ::-1]; cr = np.cross(R[1, 5] - R[0, 5], R[0, 6] - R[0, 5]); R, N = (R, N) if cr @ N[0, 5] > 0 else (R[:, ::-1], N[:, ::-1]); g.patch(R, N, (4, .06), mat, tn, dens=12)
        # storm door
        for a, b, c, d in g.rects(-dz, dz, -.04, 1.90, [(-.23, .23, .93, 1.64)]): g.quad((x - .03, d, b), (0, 0, a - b), (0, c - d, 0), 'body', body, dens=20); g.quad((x - .07, d, a), (0, 0, b - a), (0, c - d, 0), 'body', body, dens=16)
        ring((x - .029, 1.285, 0), .42, .67, .06, .02, X, -Z, 'plastic', HEX('#181818')); ring((x - .071, 1.285, 0), .42, .67, .06, .02, -X, Z, 'plastic', HEX('#181818')); glass((x - .05, 1.285, 0), .42, .67, X, -Z, scr='scr0')
        for t in (-dz - .01, dz + .01): g.box((x - .03, -.05, t - .02), (x + .012, 1.93, t + .02), 'rail', st(.8), dens=9, skip='x')
        g.box((x - .03, 1.90, -dz - .03), (x + .012, 1.94, dz + .03), 'rail', st(.8), dens=9, skip='x')
        if is_cab or A_:
            for sd in (-1, 1): z = sd * wz; ring((x + .002, 1.275, z), .52, .78, .07, .035, X, -Z, 'plastic', HEX('#0f0f0f')); glass((x - .012, 1.275, z), .52, .78, X, -Z, tint=(.05, .055, .055))
            if A_:
                face('bul1', (x - .022, 1.285, -wz), -Z, .50, emi=1.5, dens=10)                 # lit bullet, reader's right
                for sd in (-1, 1):
                    z = sd * .60
                    for yy, rr, c, ax, e in ((.70, .072, (.45, .02, .02), tl, 6.), (.40, .078, (1., .93, .78), hd, 20.)): g.lathe([(rr + .025, 0), (rr + .022, .025), (rr, .03)], (x, yy, z), 18, 'rail', dens=8, axis='x'); g.lathe([(rr, .018), (rr * .7, .024), (0, .026)], (x, yy, z), 14, 'plastic', c, dens=5, axis='x', aux=ax, emi=e)
            else:
                for sd in (-1, 1):
                    z = sd * .86; g.box((x, .28, z - .30), (x + .008, .80, z + .30), 'paint', HEX('#7a1f22') , skip='x', dens=14, bev=.003)
                    for dz_, c, ax, e, rr in ((-.10, (1., .96, .86), hd, 20., .06), (.10, (.8, .03, .02), tl, 7., .05)): g.lathe([(rr + .015, 0), (rr + .012, .018), (rr, .022)], (x + .006, .52, z + sd * dz_), 16, 'rail', dens=8, axis='x'); g.lathe([(rr, .012), (rr * .7, .02), (0, .022)], (x + .006, .52, z + sd * dz_), 14, 'plastic', c, dens=5, axis='x', aux=ax, emi=e)
                for nm in ('front2', 'front7'): ch = g.chunk; g.chunk = nm; face(nm, (x + .016, 2.13, 0), -Z, .20, emi=2.4, dens=8); g.chunk = ch
                g.box((x, 2.01, -.20), (x + .012, 2.25, .20), 'plastic', HEX('#080808'), skip='x', dens=8)
        # grab irons, chains, gate springs, anticlimber, coupler
        for sd in (-1, 1): g.tube([(x + .0, .95, sd * .47), (x + .05, .95, sd * .47), (x + .05, .2, sd * .47), (x, .2, sd * .47)], .012, 6, 'rail', dens=6); g.box((x, -.05, sd * 1.24 - .035), (x + .16, 1.05, sd * 1.24 + .035), 'rust', (.9, .85, .8), dens=8, bev=.01, skip='x')
        for y0, y1, sag in ((1.30, 1.30, .28), (.80, .80, .22)): g.tube([(x + .04, y0 - sag * math.sin(math.pi * i / 12), -.42 + .84 * i / 12) for i in range(13)], .009, 5, 'rust', dens=5)
        for k in range(3): g.box((x - .02, -.12 - k * .055, -1.18), (x + .16 - k * .012, -.085 - k * .055, 1.18), 'rust', (.55, .5, .47), dens=8)
        g.box((x - .3, -.62, -.16), (x + .30, -.38, .16), 'rust', (.7, .65, .6), dens=8, bev=.03); g.box((x + .30, -.66, -.21), (x + .39, -.34, .21), 'rust', (.8, .75, .7), dens=8, bev=.02); [g.tube([(x + .05, -.3, sd * .3), (x + .25, -.52, sd * .34), (x + .38, -.5, sd * .25)], .02, 6, 'plastic', HEX('#141210'), dens=4) for sd in (-1, 1)]
        # inside bulkhead / cab partition
        k = len(g.parts); bx = HL - 1.45 if is_cab else HL - .1; g.quad((bx, 2.22, -W + .075), (0, 0, 2 * W - .15), (0, -2.2, 0), 'plastic', WALLC, dens=14) if is_cab else [g.quad((bx, d, a), (0, 0, b - a), (0, c - d, 0), 'plastic', WALLC, dens=14) for a, b, c, d in g.rects(-W + .075, W - .075, FLO, 2.2, [(-dz, dz, FLO, 1.9)])]
        for p in g.parts[k:]: q = p['P'][:, 1]; q[q > 2.199] = 2.23    # up past the crown of the ceiling
        if is_cab: g.box((bx - .02, FLO, -.36), (bx, 1.93, .36), 'body', body, skip='Xy', dens=14, bev=.004); g.quad((bx - .022, 1.62, -.17), (0, 0, .34), (0, -.55, 0), 'plastic', HEX('#0b0d0e'), dens=8); face('svc1' if A_ else 'rules', (bx - .004, 1.35, -.8), Z, .5, dens=10); face('nosmoke', (bx - .004, 1.45, .78), Z, .22, dens=8); g.box((bx - .05, .98, .22), (bx - .02, 1.02, .30), 'rail', dens=6)
        g.tf = I4
    end(1, cab[0]); end(-1, cab[1])
    return g
CARS = dict(A=('A', (True, True)), Bc=('B', (True, False)), Bm=('B', (False, False)))
if __name__ == '__main__':
    import sys; from station import check
    for n, (k, c) in CARS.items(): g = car(k, sys.argv[1], c); print(n, 'verts', sum(len(p['P']) for p in g.parts), 'patches', len(g.patches), 'reversed', check(g), {c: sum(len(p['P']) for p in g.parts if p['chunk'] == c) for c in {p['chunk'] for p in g.parts}})
