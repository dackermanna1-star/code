"""Pilot block: Brooklyn tax block 5423 (Parkville Avenue, Lawrence Avenue, Ocean Parkway). 41 buildings, every number in metres.

Shape and layout were measured on the 1983-88 tax photos after solving where each camera stood (cameras.json); roofs and yards on the
city's 2024 aerial; footprints and heights are the city's own. Whatever no picture shows is inferred and marked guessed=True.
"""
from kit import *
F5423 = Frame(-32.1, -2552., -3375.)
TAX, AER, CITY, PLU, ROW, RULE, EX, BOS, AIA = 'tax80s', 'ortho2024', 'city3d', 'pluto', 'row', 'rule', 'example140', 'brownstoner2014', 'aia1902'

# material: texture, size of one repeat in metres, colour. Colours sampled on the photos, balanced against white trim in the same photo.
MATS = {
    'rowbrick': ['brick', 1.63, [150, 124, 88]], 'rowstucco': ['stucco', 3, [226, 223, 208]], 'rowdark': ['brick', 1.63, [122, 104, 74]], 'rowarch': ['soldier', .9, [140, 126, 88]], 'tile': ['shingle', 1.1, [164, 92, 58]],
    'whiteside': ['clap', 1.6, [228, 228, 222]], 'endpaint': ['stucco', 4, [232, 232, 226]], 'grpaint': ['stucco', 3, [222, 222, 214]], 'steps': ['concrete', 2, [178, 172, 160]], 'brickstep': ['brick2', 1.63, [150, 112, 84]],
    'b88': ['brick', 1.63, [206, 182, 128]], 'b1': ['brick', 1.63, [202, 178, 126]], 'green': ['shingle', 1.4, [86, 104, 84]], 'white': ['plain', 2, [228, 226, 218]], 'stone': ['stone', 2.4, [205, 200, 188]],
    'b58': ['brick', 1.63, [160, 108, 66]], 'b59': ['brick', 1.63, [164, 112, 70]], 'b57': ['stucco', 3, [226, 222, 212]], 'b57b': ['brick', 1.63, [150, 104, 70]],
    'b61': ['brick', 1.63, [156, 112, 78]], 's61': ['stucco', 3, [222, 218, 206]], 'v65': ['clap', 1.6, [226, 224, 216]], 'roof65': ['shingle', 2.6, [150, 112, 84]], 'v67': ['clap', 1.6, [222, 217, 202]], 'roof67': ['shingle', 2.6, [136, 118, 102]], 'v69': ['clap', 1.6, [226, 226, 216]], 'dkroof': ['shingle', 2.6, [92, 90, 88]],
    'b62': ['brick', 1.63, [186, 140, 116]], 'b63': ['brick', 1.63, [188, 144, 120]], 'b85': ['brick', 1.63, [184, 148, 122]], 'b185': ['brick', 1.63, [182, 142, 116]], 's85': ['stone', 2.4, [214, 206, 190]],
    'sh12': ['shingle', 1.5, [176, 176, 166]], 'cream': ['stucco', 3, [226, 220, 200]], 'b140': ['brick', 1.63, [130, 102, 90]], 'fas': ['plain', 2, [104, 92, 80]],
    'lime': ['stone', 2.6, [196, 192, 182]], 'granite': ['concrete', 2, [150, 148, 142]], 'b154': ['brick', 1.63, [142, 92, 74]], 'b160': ['brick', 1.63, [116, 82, 62]], 'pan': ['metal', 2.4, [122, 118, 110]],
    'b186': ['brick', 1.63, [112, 86, 68]], 'p186': ['stucco', 3, [196, 194, 184]], 'b190': ['brick', 1.63, [206, 200, 176]], 'cast': ['stone', 2, [208, 200, 186]], 'sh200': ['shingle', 1.5, [184, 122, 84]], 'dk200': ['stucco', 3, [88, 76, 60]], 'v202': ['clap', 1.6, [116, 120, 112]],
    'b716': ['brick', 1.63, [204, 184, 144]], 'q716': ['brick2', 1.63, [178, 152, 116]], 'gl': ['metal', 2.4, [96, 104, 110]], 'b47': ['brick', 1.63, [184, 176, 164]], 'b702': ['brick', 1.63, [168, 112, 92]], 'pl': ['plain', 2, [120, 116, 108]],
}
WHT, OFF, DKG, BLK, IRON, TAN = [230, 228, 220], [214, 210, 198], [72, 74, 72], [34, 34, 36], [34, 35, 37], [196, 176, 140]
LOTS = {}
def house(lot, bin):
    def w(f): LOTS[lot] = (bin, f); return f
    return w
YARD = -30.3                                             # fence line along Parkville Avenue (2024 aerial)

# ------------------------------------------------------------------ 1925 row, lots 70-84: fourteen houses of one design, built in mirrored pairs
def row(b, bay, wall, R, yf=-27.58, yr=-25.28, up='rowstucco', low='rowbrick', arch=True, step=True, tri1=(.8, 1.3, .8), dr=('storm', [232, 231, 226]), ac=(), end=None, porch=False, hedge='hedge', shut=False, seen=TAX, conf=.85):
    """bay = (x0, x1) of the projecting bay, wall = x of the party wall across the recessed entrance; R = roof height above sea level."""
    x0, x1 = bay; right = wall > x1; W = x1 - x0; b.c = MATS[low][2]; brk = low == 'rowbrick' or low == 'b84'
    m = [[-99, low], [-3.1, up]]; a, c = W * .26, W * .72
    o = [[-9, 0, W], [.3, 0, W], [.3, a, c], [.65, a, c]] if step else [[-9, 0, W], [.35, 0, W]]
    f = b.park(x0, x1, yf, R, 0, m, outline=o); cop = [150, 140, 112]
    for p, q, z in ((0, a, .3), (a, c, .65), (c, W, .3)) if step else ((0, W, .35),): f.box(p - .03, q + .03, -.22, .05, z - .03, z + .06, cop, far=1)
    f.win(W/2, -3.0, 2.86, 1.86, n=[.8, 1.35, .8], sl=[.09, .11, WHT], **({'ac': [1]} if 2 in ac else {}))
    f.win(W/2, -5.86, 2.8, 1.76, n=list(tri1), sl=[.09, .1, WHT], **({'ac': [1]} if 1 in ac else {}), **({'pic': 1} if shut else {}))
    f.win(W/2, -7.12, .72, .56, bar=1, dk=1)
    if arch:
        f.add('arch', u0=.42, u1=W - .42, z=-1.0, ri=.62, th=.15, d=.04, c='rowarch').box(.42, W - .42, 0, .03, -1.13, -1.05, [150, 136, 96], far=1)
        for u, z, r in ((W/2, .16, .16), (.62, -.28, .11), (W - .62, -.28, .11)): f.add('med', u=u, z=z, r=r, c=[196, 184, 146], c2=[170, 152, 112])
        for u, s in ((0, 1), (W, -1)): f.add('quoin', u=u, s=s, z0=-3.1, z1=.2, c=MATS['rowdark'][2] if brk else [150, 128, 90], c2='rowdark')
    else: f.box(.5, W - .5, 0, .08, -1.12, -1.0, [70, 62, 54], far=1)
    # the narrow side of the bay, facing the entrance
    g = b.east(x1, yf, yr, R, .3, m) if right else b.west(x0, yf, yr, R, .3, m); ug = 1.35 if not right else g.l - 1.35
    g.win(ug, -3.0, .74, 1.8, sl=[.07, .1, WHT]).win(ug, -5.8, .74, 1.7, sl=[.07, .1, WHT]); g.box(0, g.l, -.2, .04, .27, .36, cop, far=1)
    if arch: g.add('quoin', u=0 if right else g.l, s=1 if right else -1, z0=-3.1, z1=.2, c=MATS['rowdark'][2], c2='rowdark')
    # recessed entrance: v = distance from the bay
    r0, r1 = (x1, wall) if right else (wall, x0); V = r1 - r0; e = b.park(r0, r1, yr, R, .05, [[-99, low], [-3.1, up]]); v = (lambda q: q) if right else (lambda q: V - q); I = lambda p, q: sorted((v(p), v(q)))
    e.win(v(.72), -3.05, .84, 1.6, sl=[.07, .1, WHT]); e.box(-.02, V + .02, -.2, .05, .02, .11, cop, far=1).box(0, V, 0, .025, -1.32, -1.2, MATS['rowdark'][2], far=1)
    if arch: e.add('quoin', u=v(V), s=-1 if right else 1, z0=-3.1, z1=0, c=MATS['rowdark'][2], c2='rowdark').add('med', u=v(V - .62), z=-.55, r=.12, c=[196, 184, 146], c2=[170, 152, 112])
    zd = -6.6; e.door(v(.68), zd, .96, 2.12, dr[0], c=dr[1], D=.12); p, q = I(0, 1.62)
    if not porch: e.add('hood', u0=p, u1=q, z0=-4.12, z1=-3.62, D=.82, c='tile', hl=0 if right else 1, hr=1 if right else 0)
    e.add('lamp', u=v(1.34), z=-4.75); e.box(*I(V - .1, V - .02), .0, .08, -8, .0, [196, 192, 180])
    p, q = I(.02, 1.42); e.box(p, q, 0, 1.05, -8.6, zd - .02, 'brickstep', h=1).add('steps', u0=p, u1=q, d=1.05, z=zd - .02, n=6, c='steps', r=.18, t=.27)
    e.add('rail', p=[[v(1.42), .05, zd], [v(1.42), 1.05, zd]], h=.9, c=IRON).add('rail', p=[[v(1.42), 1.05, zd], [v(1.42), 2.6, zd - 1.05]], h=.9, c=IRON)
    # front yard: hedge or low fence along the sidewalk, planting under the bay
    d = abs(YARD - yf)
    if hedge == 'hedge': f.add('hedge', u0=.1, u1=W - .1, d0=d - .85, d1=d - .15, h=1.0, c=[74, 92, 52])
    elif hedge == 'iron': f.add('fence', u0=0, u1=W, d=d, h=.8, c=IRON).add('hedge', u0=.4, u1=W - .5, d0=.35, d1=1.1, h=.8, c=[74, 92, 52])
    elif hedge == 'wall': f.add('fence', u0=0, u1=W, d=d, wall=.55, h=.55, c=IRON, wc='rowbrick').add('hedge', u0=.3, u1=W - .3, d0=.4, d1=1.1, h=.7, c=[84, 98, 58])
    if porch:                                             # lot 84: open porch under an awning across the ground floor
        f.add('hood', u0=-1.7, u1=W, z0=-5.0, z1=-4.45, D=1.9, c='white', hl=0, hr=0); f.add('rail', p=[[0, 1.8, -6.75], [W - .1, 1.8, -6.75]], h=.85, c=OFF, far=1).add('steps', u0=-1.5, u1=-.06, d=1.9, z=-6.79, n=4, c='steps', r=.19, t=.28)
        for u in (-1.6, W * .33, W - .12): f.add('col', u=u, d=1.8, z0=-6.75, z1=-5.05, r=.05, c=OFF, sq=1)
        f.box(-1.7, W, .02, 1.9, -9, -6.77, 'rowbrick', h=1)
    # end walls: white siding with five windows a floor and a cellar line (131 and 133 Parkville, across the driveway)
    if end:
        xe, y0 = end; L_ = abs(y0 - yf); g = b.east(xe, yf, y0, R, .0, [[-99, 'rowbrick'], [-7.3, 'grpaint'], [-5.75, 'endpaint']]) if xe >= x1 else b.west(xe, yf, y0, R, .0, [[-99, 'rowbrick'], [-7.3, 'grpaint'], [-5.75, 'endpaint']])
        S = (lambda q: q) if xe >= x1 else (lambda q: L_ - q)      # q measured from the street end
        for q, w in ((3.6, 1.35), (6.45, .86), (8.45, .86), (11.9, 1.5), (14.4, .8)): g.win(S(q), -2.75, w, 1.75, n=[1, 1] if w > 1.2 else [1], sl=[.06, .08, WHT]).win(S(q), -5.7, w, 1.75, n=[1, 1] if w > 1.2 else [1], sl=[.06, .08, WHT])
        for q, w in ((3.65, .55), (8.3, .75), (11.5, 1.0)): g.win(S(q), -7.35, w, .85, dk=1, bar=2)
        g.door(S(9.8), -7.75, .8, 1.95, 'panel', c=[110, 100, 88]).box(0, g.l, 0, .05, -5.95, -5.78, WHT, far=1).box(-.02, g.l + .02, -.2, .08, -.02, .12, WHT, far=1).box(0, g.l, 0, .06, -.62, -.5, OFF, far=1)
        g.add('quoin', u=S(0), s=1 if xe >= x1 else -1, z0=-3.1, z1=0, c=MATS['rowdark'][2], c2='rowdark')
    lab = seen == TAX; b.fact('walls', 'tan-brown brick below, white stucco above' if up == 'rowstucco' else 'tan-brown brick below, white siding above', seen, conf, not lab).fact('floors', '2 over a cellar', seen, .95).fact('window grid', 'three-part window in the bay on both floors, one window over the door, one narrow window a floor on the side of the bay', seen, conf, not lab)
    b.fact('parapet', 'stepped, with brick arch, round medallions and quoins' if arch else 'plain', seen, conf, not lab).fact('entrance', 'recessed, clay-tile hood, about six steps up' if not porch else 'open porch with awning and railing', seen, conf - .1, not lab).fact('front yard', hedge, TAX if lab else ROW, .45, not lab).fact('paint, doors, blinds today', 'as in the 1980s photo', RULE, .4, True)

def R0(gz, h): return gz + h
MATS['b84'] = ['brick', 1.63, [170, 140, 98]]
house(70, 3127922)(lambda b: row(b, (-10.53, -6.4), -4.57, 21.52, yr=-25.29, hedge='wall', dr=('storm', [70, 60, 52])))
house(71, 3127923)(lambda b: row(b, (-14.42, -10.53), -16.6, 21.54, yf=-27.56, yr=-25.2, dr=('panel', [150, 84, 46]), hedge='hedge'))
house(72, 3127924)(lambda b: row(b, (-22.6, -18.42), -16.6, 21.54, yf=-27.56, yr=-25.2, hedge='wall', conf=.8))
house(73, 3127925)(lambda b: row(b, (-26.8, -22.6), -28.7, 21.54, yf=-27.56, yr=-25.2, hedge='iron', conf=.6))
house(74, 3127926)(lambda b: row(b, (-34.8, -30.9), -28.7, 21.54, yf=-27.56, yr=-25.2, shut=True, hedge='hedge', dr=('panel', [226, 224, 216])))
house(75, 3127927)(lambda b: row(b, (-38.9, -34.8), -41.0, 21.52, yf=-27.54, yr=-25.2, ac=(2,), dr=('storm', [60, 58, 56]), hedge='hedge'))
house(76, 3127928)(lambda b: row(b, (-46.96, -43.0), -41.0, 21.54, yf=-27.54, yr=-25.2, ac=(1, 2), end=(-46.96, -7.6), hedge='iron'))
house(78, 3127929)(lambda b: row(b, (-57.2, -53.25), -59.03, 21.6, yf=-27.56, yr=-25.28, end=(-53.25, -7.6), hedge='wall'))
house(79, 3127930)(lambda b: row(b, (-65.13, -61.4), -59.03, 21.6, yf=-27.6, yr=-25.29, hedge='hedge'))
house(80, 3127931)(lambda b: row(b, (-69.4, -65.13), -71.3, 21.6, yf=-27.6, yr=-25.37, hedge='hedge', conf=.75))
house(81, 3127932)(lambda b: row(b, (-77.43, -73.5), -71.3, 21.62, yf=-27.66, yr=-25.38, hedge='iron', seen=ROW, conf=.55))
house(82, 3127933)(lambda b: row(b, (-81.8, -77.43), -83.63, 21.6, yf=-27.66, yr=-25.44, up='whiteside', arch=False, step=False, hedge='iron'))
house(83, 3127934)(lambda b: row(b, (-89.7, -85.7), -83.63, 21.68, yf=-27.7, yr=-25.44, up='whiteside', arch=False, step=False, hedge='iron'))
house(84, 3127935)(lambda b: row(b, (-93.8, -89.7), -95.53, 21.74, yf=-27.76, yr=-25.66, up='whiteside', low='b84', arch=False, step=False, porch=True, hedge='none', conf=.7))

# ------------------------------------------------------------------ 99-101 Parkville Avenue: a 1901 pair with bracketed cornice and brick porticos
def pair(b, bay, rec, yf, yr, z0, top, m, seen):
    x0, x1 = bay; r0, r1 = rec; L_ = r1 < x1 and r0 < x0      # entrance to the left of the bay
    b.c = MATS[m][2]; W = x1 - x0; f = b.park(x0, x1, yf, z0, top + .85, m); cor = [116, 110, 100]
    for z, h in ((5.72, 1.6), (2.95, 1.62)): f.win(W/2 - .12 if L_ else W/2 + .12, z, 1.78, h, n=[1, 1], mu=.14, sl=[.1, .12, WHT]).box(W/2 - 1.1, W/2 + 1.05, 0, .06, z + h + .02, z + h + .34, WHT, far=1)
    f.box(0, W, 0, .06, 2.08, 2.26, WHT, far=1).win(W/2, .95, .9, .6, dk=1, bar=2)
    V = r1 - r0; e = b.park(r0, r1, yr, z0, top + .85, m); v = (lambda q: q) if L_ else (lambda q: V - q)
    e.win(v(.72), 6.02, .78, 1.28, sl=[.08, .1, WHT]).box(v(.72) - .52, v(.72) + .52, 0, .06, 7.32, 7.6, WHT, far=1).door(v(1.15), 1.45, 1.1, 2.5, 'glass', c=[92, 66, 48], tr=.45, D=.25)
    q = b.west(x0, yf, yr, z0, top + .85, m) if L_ else b.east(x1, yf, yr, z0, top + .85, m)
    for g in (f, e, q):                                     # one cornice and mansard round all three faces
        own = g is f; g.add('corn', u0=0, u1=g.l, z=top, ol=1 if own and L_ else 0, or_=0, p=[[0, .42, .28, .5, cor], [0, .1, -.32, -.18, cor], [0, .16, -.18, .28, [70, 66, 60]]], k=[[.42, .12, .34, -.12, .28, cor]], c=cor)
        g.add('q', p=[[-.0, .34, top + .5], [g.l, .34, top + .5], [g.l, .02, top + .98], [0, .02, top + .98]], c='green')
    # portico: brick piers, white caps, dark dentilled cornice and a flat roof with parapet
    D = 1.55; a, c = sorted((v(0), v(V)))
    for u in (v(.3), v(V - .28)):
        e.box(u - .26, u + .26, D - .54, D, -.6, 4.62, m, h=1).box(u - .33, u + .33, D - .61, D + .07, 2.95, 3.15, WHT).box(u - .32, u + .32, D - .6, D + .06, 4.42, 4.62, WHT)
    e.box(a, c, 0, D, 4.62, 4.96, WHT, h=1, far=1).box(a - .12, c + .12, 0, D + .16, 4.96, 5.38, [66, 62, 56], far=1).box(a - .2, c + .2, 0, D + .26, 5.38, 5.52, cor, far=1).add('r', p=[a, a + .09, D + .16, D + .23, 5.04, 5.38], n=int((c - a) / .2) + 1, st=.2, c=cor)
    e.box(a, c, 0, D - .06, -.8, 1.43, 'steps', h=1).add('steps', u0=v(1.15) - .75, u1=v(1.15) + .75, d=D - .06, z=1.43, n=7, c='steps', r=.185, t=.26)
    for s in (-.75, .75): e.add('rail', p=[[v(1.15) + s, D, 1.43], [v(1.15) + s, D + 1.82, .15]], h=.85, c=IRON)
    f.add('fence', u0=0, u1=W, d=abs(YARD - yf), h=1.0, c=IRON).add('hedge', u0=.3, u1=W - .3, d0=.3, d1=1.3, h=1.1, c=[70, 90, 50])
    lab = seen == TAX; b.fact('walls', 'yellow-tan brick, white stone lintels and sills', seen, .85 if lab else .6, not lab).fact('floors', '2 over a cellar', seen, .95).fact('window grid', 'paired windows in the wide bay, one window over the entrance', seen, .85 if lab else .6, not lab).fact('cornice', 'dark bracketed cornice with a green mansard above', seen, .8 if lab else .55, not lab).fact('entrance', 'portico on brick piers', seen, .75 if lab else .5, not lab).fact('door', 'glazed wood door with transom', RULE, .3, True)

@house(88, 3127937)
def _(b):
    pair(b, (-118.1, -114.9), (-120.45, -118.1), -28.35, -27.5, 13.8, 8.12, 'b88', TAX)
    g = b.east(-114.9, -28.35, -27.3, 13.8, 8.97, 'b88')
@house(1, 3127899)
def _(b):
    pair(b, (-126.1, -122.8), (-122.8, -120.45), -28.3, -27.5, 13.8, 8.12, 'b1', ROW)
    g = b.west(-126.1, -28.3, -12.3, 13.8, 8.2, 'b1')
    for q in (2.6, 6.0, 9.6, 13.0): g.win(q, 5.72, .9, 1.6, sl=[.08, .1, WHT]).win(q, 2.95, .9, 1.62, sl=[.08, .1, WHT]); g.box(q - .6, q + .6, 0, .05, 7.34, 7.6, WHT).box(q - .6, q + .6, 0, .05, 4.59, 4.86, WHT)
    b.fact('west side windows', 'four a floor', RULE, .3, True)

# ------------------------------------------------------------------ 169-173 Parkville Avenue: three brick row houses of 1910
def brick3(b, x0, x1, z0, top, m, base, door, seen, conf, tint=WHT):
    b.c = MATS[m][2]; W = x1 - x0; f = b.park(x0, x1, -28.2, z0, top, [[-99, base], [1.62, m]]); k = W / 5.95; cu = [c * k for c in (.98, 2.92, 4.95)]; grey = [198, 202, 200]
    def ear(u, z, w):                                        # white lintel with ears and a keystone
        f.box(u - w/2, u + w/2, 0, .07, z, z + .2, tint, far=1).box(u - .11, u + .11, 0, .1, z, z + .3, tint)
        for s in (-1, 1): f.box(u + s * w/2 - .1, u + s * w/2 + .1, 0, .09, z - .14, z + .24, tint)
    for u in cu: f.win(u, 5.32, .82, 1.6, sl=[.05, .06, tint], D=.14); ear(u, 6.98, 1.08)
    for u in cu[:2]: f.win(u, 2.36, .86, 1.7, sl=[.1, .12, tint], D=.14); ear(u, 4.12, 1.12); f.win(u, .72, .9, .62, dk=1, bar=2)
    f.box(0, W, 0, .07, 5.16, 5.3, tint, far=1).box(0, cu[2] - .95, 0, .07, 1.5, 1.74, tint, far=1).door(cu[2], 1.8, 1.42, 2.2, door[0], n=2, c=door[1], fc=door[2], tr=.42, D=.42, kp=.28); ear(cu[2], 4.1, 1.76)
    f.box(0, W, 0, .06, 7.52, 8.12, grey, far=1).box(0, W, 0, .09, 7.48, 7.58, WHT, far=1).add('corn', u0=0, u1=W, z=8.12, p=[[0, .48, .46, .66, grey], [0, .14, 0, .46, DKG], [0, .4, .34, .46, grey]], k=[[.24, .1, .3, .06, .34, grey], [cu[1] - cu[0], .2, .44, -.3, .46, grey]], c=grey)
    f.box(cu[2] - .85, cu[2] + .85, 0, .35, -.5, 1.78, 'steps', h=1).add('steps', u0=cu[2] - .72, u1=cu[2] + .72, d=.35, z=1.78, n=7, c='steps', r=.19, t=.25)
    for s in (-1, 1): f.box(cu[2] + s * .86 - .16, cu[2] + s * .86 + .16, 0, .7, -.5, 2.02, 'steps', h=1).add('rail', p=[[cu[2] + s * .8, .7, 1.55], [cu[2] + s * .8, 2.05, .5]], h=.85, c=IRON)
    f.add('fence', u0=0, u1=cu[2] - .95, d=1.35, h=1.05, c=IRON, wall=.18, wc='steps')
    lab = seen == TAX; b.fact('walls', 'brown-orange brick' if m != 'b57' else 'brick, painted white above the base', seen, conf, not lab).fact('floors', '2 over a high cellar', seen, .95).fact('window grid', 'three bays: windows at 0.98 and 2.92 m, entrance at 4.95 m from the left, three windows above', seen, conf, not lab).fact('cornice', 'pressed-metal cornice with brackets and dentils over a plain frieze', seen, conf, not lab).fact('entrance', 'double door with transom up seven steps', seen, conf - .1, not lab).fact('front fence', 'iron on a low curb', TAX, .6)
house(58, 3127914)(lambda b: brick3(b, 60.58, 66.38, 13.2, 8.4, 'b58', 'b58', ('storm', [38, 36, 36], [30, 30, 32]), TAX, .9))
house(59, 3127915)(lambda b: brick3(b, 54.3, 60.58, 13.2, 8.34, 'b59', 'b59', ('panel', [226, 224, 214], WHT), TAX, .75))
@house(57, 3127913)
def _(b):
    brick3(b, 66.38, 72.5, 13.2, 8.26, 'b57', 'b57b', ('panel', [70, 46, 36], WHT), TAX, .65)
    b.east(72.5, -28.2, -28.0, 13.2, 8.26, 'b57')

# ------------------------------------------------------------------ 163 Parkville Avenue: house of worship; glazed upstairs porch on brick, white wall set back behind it
@house(61, 3127916)
def _(b):
    b.c = [170, 130, 98]; z = 13.2
    G = dict(mu=.14, t='pic', D=.08, c=WHT); SM = dict(gr=[3, 4], t='pic')
    f = b.park(44.7, 50.8, -26.3, z, 6.62, 'b61')              # middle: white stair up to a door in the glazed porch
    f.win(.95, 5.2, 1.6, 1.15, n=[1, 1], **G).door(2.75, 4.02, 1.0, 2.3, 'storm', c=WHT, D=.1).win(4.75, 5.2, 2.5, 1.15, n=[1, 1, 1], **G).win(.85, 2.6, 1.05, 1.5, **SM).win(4.9, 2.6, 1.3, 1.5, n=[1, 1]).box(-.05, 6.15, 0, .1, 6.42, 6.6, WHT, far=1)
    f.box(1.75, 3.75, .02, 1.0, -.5, 4.0, 'grpaint', h=1, far=1).add('steps', u0=1.8, u1=3.7, d=1.0, z=4.0, n=19, c='grpaint', r=.19, t=.17)
    for u in (1.8, 3.7): f.add('rail', p=[[u, .02, 4.0], [u, 1.0, 4.0]], h=.9, c=OFF, kk='wood').add('rail', p=[[u, 1.0, 4.0], [u, 4.2, .45]], h=.9, c=OFF, kk='wood')
    g = b.park(41.5, 44.7, -25.5, z, 6.62, 'b61'); g.win(1.6, 5.2, 2.6, 1.15, n=[1, 1, 1], **G).win(.95, 2.6, 1.05, 1.5, **SM).door(2.4, .7, .98, 2.9, 'storm', c=WHT, kp=.9).box(1.75, 3.05, .02, .8, -.8, .68, 'steps', h=1).add('steps', u0=1.75, u1=3.05, d=.8, z=.68, n=4, c='steps', r=.2, t=.27).box(.3, 3.1, 0, .05, 4.12, 4.26, WHT).box(-.02, 3.2, 0, .1, 6.42, 6.6, WHT, far=1)
    g = b.park(50.8, 54.3, -25.5, z, 6.62, 'b61'); g.win(1.75, 5.2, 2.9, 1.15, n=[1, 1, 1], **G).win(1.75, 2.6, 1.3, 1.5, n=[1, 1]).box(0, 3.52, 0, .1, 6.42, 6.6, WHT, far=1)
    b.east(50.8, -26.3, -25.5, z, 6.62, 'b61'); b.west(44.7, -26.3, -25.5, z, 6.62, 'b61')
    m = b.park(41.5, 54.3, -20.7, z, 17.3, 's61')
    for u in (1.7, 4.0, 6.4, 8.8, 11.1): m.win(u, 10.6, 1.1, 1.7, sl=[.06, .1, OFF]).win(u, 13.9, 1.1, 1.7, sl=[.06, .1, OFF])
    m.box(0, 12.8, 0, .12, 17.05, 17.35, OFF, far=1); s = b.park(41.5, 54.3, -23.4, z, 9.75, 's61'); s.box(0, 12.8, 0, .1, 9.6, 9.8, OFF, far=1)
    b.fact('walls', 'tan brick below a glazed porch, white wall above', TAX, .75).fact('window grid, street porch', 'four wide lights over brick; entrance with small-paned windows on both sides', TAX, .75).fact('entrance', 'white stair up to the glazed porch, small door beside it', TAX, .8).fact('east third of the front', 'like the west part (outside the photo)', RULE, .35, True).fact('upper block', 'two rows of five windows (altered in 2006, after the photo)', RULE, .25, True).fact('use', 'house of worship (building class M1)', PLU, .95)

# ------------------------------------------------------------------ 155 Parkville Avenue: gabled wooden house with an open porch
@house(65, 3127919)
def _(b):
    b.c = MATS['v65'][2]; z = 13.5; Y = -26.42; x0, x1 = 18.12, 25.22; W = x1 - x0; k = 18.12 - 17.6
    f = b.park(x0, x1, Y, z, 0, 'v65', outline=[[-9, 0, W], [8.62, 0, W], [11.7, W/2 - .02, W/2 + .02]])
    f.win(1.15, 6.0, .85, 1.8, sl=[.07, .1, WHT]).win(5.75, 6.0, .85, 1.8, sl=[.07, .1, WHT])
    bay = [(2.0, 0), (2.5, .5), (4.2, .5), (4.7, 0)]; TB = [92, 78, 66]
    for (a, da), (c, dc) in zip(bay, bay[1:]):
        g = b.face((x0 + a, Y - da), (x0 + c, Y - dc), z, 8.05, 'v65', outline=[[5.2, 0, math.hypot(c - a, dc - da)], [8.05, 0, math.hypot(c - a, dc - da)]]); g.hang = 1; g.win(g.l / 2, 6.0, *((1.5, 1.8) if g.l > 1 else (.52, 1.8)), n=[1, 1] if g.l > 1 else [1], sl=[.05, .1, WHT])
    f.add('poly', d=[[*q] for q in bay], z=5.2, c=MATS['v65'][2], down=1)
    for u0, z0, u1, z1 in ((-.4, 8.35, W/2, 11.7), (W/2, 11.7, W + .4, 8.35)): f.add('q', p=[[u0, .5, z0 - .14], [u1, .5, z1 - .14], [u1, .5, z1 + .12], [u0, .5, z0 + .12]], c=TB, two=TB).add('q', p=[[u1, 0, z1 - .03], [u1, .5, z1 - .14], [u0, .5, z0 - .14], [u0, 0, z0 - .03]], c=TB).add('q', p=[[u0, .5, z0 + .12], [u1, .5, z1 + .12], [u1, 0, z1 + .04], [u0, 0, z0 + .04]], c='roof65')
    f.win(3.55, 9.35, 1.95, .95, n=[1, 1, 1], sl=[.07, .1, WHT])
    f.win(1.5, 2.6, 1.0, 1.7, dk=1).win(3.5, 2.6, 1.0, 1.7, dk=1).door(5.9, 1.95, 1.0, 2.1, 'panel', c=[110, 74, 50])
    f.add('hood', u0=-.25, u1=W + .25, z0=8.02, z1=8.62, D=.62, c='dkroof', f=WHT, hl=0, hr=0)
    for g in (b.east(x1, Y, -10.7, z, 8.62, 'v65'), b.west(x0, Y, -10.7, z, 8.62, 'v65')):
        for u in (3.0, 7.4, 11.8): g.win(u, 6.0, .85, 1.7, sl=[.06, .1, WHT]).win(u, 2.6, .85, 1.7, sl=[.06, .1, WHT])
    # porch: deck, white posts, flat roof, wooden rail, steps on the right
    D = 2.0; f.box(-.1, W + .1, 0, D + .25, 4.72, 5.06, WHT, far=1, h=1).box(-.1, W + .1, .02, D, 1.5, 1.92, [96, 80, 62], far=1, h=1).box(-.1, W + .1, D - .12, D - .06, -.5, 1.5, [120, 116, 104], far=1)
    for u in (.85, 5.15, 7.0): f.add('col', u=u, d=D - .15, z0=1.92, z1=4.72, r=.09, c=WHT, sq=1)
    for p, q in ((.85, 5.15), (6.6, 7.0)): f.add('rail', p=[[p, D - .15, 1.92], [q, D - .15, 1.92]], h=.85, c=WHT, k='wood')
    f.add('steps', u0=5.3, u1=6.55, d=D, z=1.9, n=9, c='steps', r=.19, t=.25)
    for u in (5.3, 6.55): f.add('rail', p=[[u, D, 1.92], [u, D + 2.2, .3]], h=.85, c=WHT, k='pipe')
    f.add('hedge', u0=.2, u1=5.0, d0=D + .1, d1=D + .8, h=1.0, c=[72, 90, 52])
    b.fact('walls', 'white siding', TAX, .85).fact('roof', 'gable to the street, brown shingles', AER, .9).fact('floors', '2 and an attic', TAX, .95).fact('window grid', 'two windows and a shallow three-part window upstairs, three-part window in the gable', TAX, .8).fact('porch', 'full width, open, steps at the right', TAX, .8)

# ------------------------------------------------------------------ 151 Parkville Avenue: gambrel cottage. The city model has a flat box here; the 2024 aerial shows the ridge
@house(67, 3127920)
def _(b):
    b.c = MATS['v67'][2]; z = 13.4; x0, x1, Y, yb, yp = 8.5, 14.5, -25.85, -14.8, -28.1; W = x1 - x0; m = W / 2; e, k, t = 5.55, 9.35, 10.65; q = .95
    p = b.park(x0, x1, yp, z, 5.12, [[-99, 'grpaint'], [3.15, 'v67']]); TR = [214, 206, 166]
    p.door(1.3, 2.3, .92, 2.32, 'storm', c=[222, 218, 204], kp=1.05, D=.06).win(4.3, 3.45, 2.05, 1.3, n=[1, 1, 1], c=[222, 214, 180], sl=[.08, .1, TR])
    p.box(-.02, W + .02, 0, .05, 3.08, 3.2, TR, far=1).add('hood', u0=-.3, u1=W + .3, z0=5.12, z1=5.75, D=.5, c='roof67', f=TR)
    p.box(.65, 1.95, 0, 1.1, -.5, 2.25, 'steps', h=1).add('steps', u0=.65, u1=1.95, d=1.1, z=2.25, n=9, c='steps', r=.2, t=.25).add('lamp', u=.55, z=4.6).add('lamp', u=2.05, z=4.6)
    for s in (.65, 1.95): p.add('rail', p=[[s, 0, 2.25], [s, 1.1, 2.25]], h=.9, c=IRON).add('rail', p=[[s, 1.1, 2.25], [s, 3.3, .45]], h=.9, c=IRON)
    for s in (b.east(x1, yp, Y, z, 5.12, [[-99, 'grpaint'], [3.15, 'v67']]), b.west(x0, yp, Y, z, 5.12, [[-99, 'grpaint'], [3.15, 'v67']])): s.win(1.1, 3.45, .8, 1.3, c=[222, 214, 180])
    f = b.park(x0, x1, Y, z, 0, 'v67', outline=[[-9, 0, W], [e, 0, W], [k, q, W - q], [t, m - .02, m + .02]])
    f.win(2.2, 6.6, .78, 1.65, sl=[.06, .1, TR], ac=[0]).win(4.0, 6.6, .85, 1.45, sl=[.06, .1, TR]).box(m - .22, m + .22, 0, .04, 9.5, 9.95, [150, 144, 124])
    g = b.lawr(x1, x0, yb, z, 0, 'v67', outline=[[-9, 0, W], [e, 0, W], [k, q, W - q], [t, m - .02, m + .02]]); g.win(1.9, 6.6, .8, 1.5).win(4.1, 6.6, .8, 1.5).win(1.6, 2.9, .9, 1.5).door(4.4, 1.6, .9, 2.1, 'panel', c=OFF).box(3.8, 5.0, .02, 1.0, -.5, 1.58, 'steps', h=1).add('steps', u0=3.8, u1=5.0, d=1.0, z=1.58, n=5, c='steps', r=.19, t=.27)
    for s in (b.east(x1, Y, yb, z, e, [[-99, 'grpaint'], [2.2, 'v67']]), b.west(x0, Y, yb, z, e, [[-99, 'grpaint'], [2.2, 'v67']])):
        for u in (2.4, 5.4, 8.4): s.win(u, 3.2, .85, 1.5, sl=[.05, .08, TR])
    d0, d1, dz = -24.55, -15.25, 8.95; zt = dz + (t - dz) * q / m; dm = b.east(x1, d0, d1, z, 0, 'v67', outline=[[e, 0, d1 - d0], [dz, 0, d1 - d0]]); dm.hang = 1
    for u in (1.6, 4.6, 7.6): dm.win(u, 6.75, .85, 1.45, sl=[.05, .08, TR])
    dm.box(-.1, dm.l + .1, 0, .26, dz - .1, dz + .06, TR, far=1)
    for ys, w in ((d0, 1), (d1, -1)):                        # cheeks of the dormer
        ck = b.face((x1 - q, ys), (x1, ys), z, 0, 'v67', outline=[[e, q - .02, q], [dz, q - (dz - e) / (k - e) * q, q], [k, 0, .2 * q]]) if w > 0 else b.face((x1, ys), (x1 - q, ys), z, 0, 'v67', outline=[[e, 0, .02], [dz, 0, (dz - e) / (k - e) * q], [k, .8 * q, q]]); ck.hang = 1
    o, y0, y1 = .28, Y - .35, yb + .15; P = lambda x, y, zz: (x, y, zz + z); a0, a1 = x0 - o, x1 + o; ez = e - o * (k - e) / q; xm = x0 + m
    b.r = [([P(a0, y0, ez), P(x0 + q, y0, k + .04), P(x0 + q, y1, k + .04), P(a0, y1, ez)], 'roof67'), ([P(x0 + q, y0, k + .04), P(xm, y0, t + .06), P(xm, y1, t + .06), P(x0 + q, y1, k + .04)], 'roof67'), ([P(xm, y0, t + .06), P(x1 - q, y0, k + .04), P(x1 - q, y1, k + .04), P(xm, y1, t + .06)], 'roof67'), ([P(x1 - q, y0, k + .04), P(a1, y0, ez), P(a1, y1, ez), P(x1 - q, y1, k + .04)], 'roof67'),
           ([P(xm, d0 - .15, t + .07), P(x1 + .26, d0 - .15, dz + .05), P(x1 + .26, d1 + .15, dz + .05), P(xm, d1 + .15, t + .07)], 'roof67'),
           ([P(x0, yp - .02, 5.14), P(x1, yp - .02, 5.14), P(x1, Y, 5.75), P(x0, Y, 5.75)], 'roof67')]
    for u0, z0, u1, z1 in ((-o, ez, q, k), (q, k, m, t), (m, t, W - q, k), (W - q, k, W + o, ez)): f.add('q', p=[[u0, .36, z0 - .2], [u1, .36, z1 - .2], [u1, .36, z1 + .06], [u0, .36, z0 + .06]], c='white', two=OFF).add('q', p=[[u1, 0, z1 - .06], [u1, .36, z1 - .2], [u0, .36, z0 - .2], [u0, 0, z0 - .06]], c='white')
    b.fact('walls', 'cream siding over a white base', TAX, .85).fact('roof', 'gambrel, ridge front to back, tan shingles', AER, .9).fact('floors', '1 and a half', TAX, .9).fact('window grid', 'closed porch with door left and a three-part window; two windows in the gable', TAX, .85).fact('ridge height', '10.65 m above the sidewalk', TAX, .6)
    b.fact('air conditioner', 'left window in the gable (1980s)', TAX, .3).fact('dormer', 'long shed dormer on the east side with a row of windows', TAX, .65)

# ------------------------------------------------------------------ 145 Parkville Avenue
@house(69, 3127921)
def _(b):
    b.skip = [0]                                          # part 0 of the city outline is the open porch
    b.c = MATS['v69'][2]; z = 13.5; x0, x1 = -3.33, 2.3; W = x1 - x0; cor = [150, 150, 142]
    f = b.park(x0, x1, -26.4, z, 8.35, 'v69')
    for u in (1.55, 4.1): f.win(u, 5.05, .95, 1.75, sl=[.08, .12, WHT]).box(u - .62, u + .62, 0, .08, 6.86, 7.02, WHT, far=1)
    f.win(1.55, 1.9, .95, 1.6, dk=1).door(4.1, 1.35, 1.0, 2.15, 'panel', c=[96, 62, 44])
    f.add('corn', u0=0, u1=W, z=7.72, p=[[0, .46, .5, .68, cor], [0, .12, 0, .5, [66, 66, 64]], [0, .1, -.42, -.3, WHT]], k=[[.55, .13, .38, -.1, .5, cor]], c=cor, ol=1, or_=1)
    for g in (b.east(x1, -26.4, -14.0, z, 7.95, 'v69'), b.west(x0, -26.4, -14.0, z, 7.95, 'v69')):
        for u in (2.6, 6.2, 9.8): g.win(u, 5.05, .85, 1.65, sl=[.06, .1, WHT]).win(u, 2.0, .85, 1.6, sl=[.06, .1, WHT])
    # porch 2 m deep: posts, white cornice, wooden rail
    D = 2.0; f.box(0, W, 0, D + .15, 3.86, 4.36, OFF, far=1, h=1).box(-.12, W + .12, 0, D + .28, 4.28, 4.42, WHT, far=1).box(0, W, .02, D, -.6, 1.32, 'grpaint', far=1, h=1)
    for u in (.22, 3.1, W - .22): f.add('col', u=u, d=D - .22, z0=1.32, z1=3.86, r=.12, c=WHT)
    f.add('rail', p=[[.22, D - .22, 1.32], [3.1, D - .22, 1.32]], h=.8, c=WHT, k='wood').add('steps', u0=3.35, u1=W - .4, d=D, z=1.3, n=6, c='steps', r=.19, t=.27).add('fence', u0=0, u1=3.2, d=3.85, h=.95, c=WHT, k='pick')
    for u in (3.35, W - .4): f.add('rail', p=[[u, D, 1.3], [u, D + 1.6, .25]], h=.85, c=IRON)
    b.fact('walls', 'white siding', TAX, .75).fact('floors', '2', TAX, .95).fact('window grid', 'two windows upstairs', TAX, .7).fact('cornice', 'bracketed, dark soffit', TAX, .75).fact('porch', 'full width with round posts', TAX, .7).fact('ground floor behind the porch', 'one window left, door right', RULE, .4, True).fact('front fence', 'white pickets', RULE, .2, True)

# ------------------------------------------------------------------ 157-159 Parkville Avenue, a pair of 1991 (lots 62, 63): the photos show the houses torn down for them
def hip91(b, x0, x1, Y, eave, door_left, m):
    b.c = MATS[m][2]; z = 13.45; W = x1 - x0; e = eave - z - .12; f = b.park(x0, x1, Y, z, e, [[-99, m]]); v = (lambda q: q) if door_left else (lambda q: W - q); w = dict(sl=[.08, .1, OFF], c=WHT)
    f.win(v(1.35), 7.35, 1.25, 1.45, n=[1, 1], **w).win(v(4.1), 7.35, 2.1, 1.45, n=[1, 1.4, 1], **w).win(v(1.35), 4.45, 1.0, 1.6, **w).win(v(4.1), 4.45, 2.1, 1.75, n=[1, 1.4, 1], **w)
    f.box(0, W, 0, .06, 3.62, 3.82, OFF, far=1).box(v(4.1) - 1.35, v(4.1) + 1.35, 0, .05, 6.3, 6.5, OFF).door(v(1.35), 1.25, 1.05, 2.2, 'panel', c=[96, 60, 44]).door(v(4.1), .22, 2.5, 2.25, 'roll', c=[214, 210, 200], D=.18)
    f.box(v(1.35) - .75, v(1.35) + .75, 0, 1.0, -.5, 1.22, 'steps', h=1).add('steps', u0=v(1.35) - .65, u1=v(1.35) + .65, d=1.0, z=1.22, n=5, c='steps', r=.19, t=.27)
    for s in (-.65, .65): f.add('rail', p=[[v(1.35) + s, 0, 1.22], [v(1.35) + s, 1.0, 1.22]], h=.9, c=IRON).add('rail', p=[[v(1.35) + s, 1.0, 1.22], [v(1.35) + s, 2.3, .4]], h=.9, c=IRON)
    f.add('rail', p=[[v(4.1) - 1.4, .5, 3.85], [v(4.1) + 1.4, .5, 3.85]], h=.95, c=IRON).box(v(4.1) - 1.45, v(4.1) + 1.45, 0, .55, 3.68, 3.83, OFF, h=1); f.box(-.12, W + .12, -.1, .4, e - .06, e + .12, OFF, far=1)
    b.fact('floors', '3', PLU, .9).fact('roof', 'hipped, reddish shingles', AER, .9).fact('walls', 'light brown brick', RULE, .3, True).fact('window grid', 'three-part window beside a narrower bay on both upper floors', RULE, .3, True).fact('entrance', 'garage below, door up five steps', RULE, .3, True).fact('driveway', 'one car deep in front', AER, .8)
@house(63, 3344616)
def _(b): hip91(b, 29.35, 35.25, -28.3, 23.6, True, 'b63'); b.east(35.27, -28.3, -26.8, 13.45, 9.95, 'b63')
house(62, 3127918)(lambda b: hip91(b, 35.27, 41.5, -26.8, 23.5, False, 'b62'))

# ------------------------------------------------------------------ 2006 houses: lot 85 is one outline in the city data but two houses, two roofs and two driveways in the aerial
def new06(b, x0, x1, Y, z, top, m, flip, last=True):
    b.c = MATS[m][2]; W = x1 - x0; f = b.park(x0, x1, Y, z, top, [[-99, 's85'], [3.1, m]]); v = (lambda q: W - q) if flip else (lambda q: q); w = dict(sl=[.07, .1, OFF], c=WHT)
    f.door(v(W * .3), .2, 2.4, 2.2, 'roll', c=[222, 218, 208], D=.2).door(v(W * .76), .55, 1.0, 2.2, 'panel', c=[86, 52, 40], D=.2).box(0, W, 0, .07, 2.95, 3.15, OFF, far=1)
    for zf in (3.75, 6.75): f.win(v(W * .3), zf, 1.9, 1.75, n=[1, 1.2, 1], **w).win(v(W * .76), zf + .25, 1.0, 1.5, **w)
    f.box(0, W, 0, .05, 6.05, 6.2, OFF, far=1).box(-.02, W + .02, -.25, .1, top - .35, top + .02, OFF, far=1)
    f.box(v(W * .3) - 1.3, v(W * .3) + 1.3, 0, .95, 3.15, 3.3, OFF, h=1, far=1).add('rail', p=[[v(W * .3) - 1.3, .92, 3.3], [v(W * .3) + 1.3, .92, 3.3]], h=1.0, c=IRON)
    for s in (-1.3, 1.3): f.add('rail', p=[[v(W * .3) + s, 0, 3.3], [v(W * .3) + s, .92, 3.3]], h=1.0, c=IRON)
    f.box(v(W * .76) - .7, v(W * .76) + .7, 0, .9, -.4, .53, 'steps', h=1).add('steps', u0=v(W * .76) - .65, u1=v(W * .76) + .65, d=.9, z=.53, n=2, c='steps', r=.18, t=.28)
    b.fact('floors', '3', PLU, .9).fact('walls', 'light brick over a stone-faced ground floor', RULE, .3, True).fact('window grid', 'three-part window and a single window on both upper floors', RULE, .25, True).fact('entrance', 'garage and door at street level', RULE, .3, True).fact('driveway', 'cars parked in front of each house', AER, .85)
@house(85, 3127936)
def _(b):
    new06(b, -114.85, -108.45, -27.3, 13.75, 10.75, 'b85', False); new06(b, -108.45, -102.0, -27.25, 13.75, 10.75, 'b85', True); b.facts = b.facts[:5]; b.fact('houses', 'two attached houses under one city outline', AER, .85)
house(185, 3397540)(lambda b: new06(b, -102.0, -95.52, -27.22, 13.75, 9.6, 'b185', True))

# ------------------------------------------------------------------ 122 Lawrence Avenue: shingled cottage with a white porch
@house(12, 3127900)
def _(b):
    b.c = MATS['cream'][2]; z = 13.6; x1, x0, Y = -88.85, -95.62, 24.82; W = x1 - x0; e, t = 5.35, 8.25; h = W/2
    f = b.face((-88.88, 24.88), (-95.67, 24.74), z, 0, 'sh12', outline=[[-9, 0, W], [e, 0, W], [t, h - .02, h + .02]]); TD = [58, 50, 44]
    f.win(2.35, 4.95, .74, 1.4, c=WHT, sl=[.07, .08, TD]).win(4.2, 4.95, .74, 1.4, c=WHT, sl=[.07, .08, TD], ac=[0])
    for u in (2.35, 4.2): f.box(u - .5, u - .38, 0, .05, 4.9, 6.45, TD).box(u + .38, u + .5, 0, .05, 4.9, 6.45, TD).box(u - .5, u + .5, 0, .05, 6.36, 6.5, TD)
    f.win(1.85, 1.95, .85, 1.55, sl=[.07, .08, WHT]).win(3.55, 1.95, .85, 1.55, sl=[.07, .08, WHT]).door(5.4, .78, .92, 2.15, 'storm', c=WHT, D=.08, kp=.85)
    for (u0, z0, u1, z1) in ((-.38, e - .33, h, t), (h, t, W + .38, e - .33)): f.add('q', p=[[u0, .42, z0 - .16], [u1, .42, z1 - .16], [u1, .42, z1 + .1], [u0, .42, z0 + .1]], c=TD, two=TD).add('q', p=[[u1, 0, z1 - .04], [u1, .42, z1 - .16], [u0, .42, z0 - .16], [u0, 0, z0 - .04]], c=TD)
    # porch: white square posts, balusters, sloped shingle roof with a white gutter, four steps at the right
    D = 2.75; f.add('hood', u0=-.25, u1=W + .25, z0=3.72, z1=4.42, D=D + .3, c='dkroof', f=WHT, hl=0, hr=0).box(0, W, .02, D, .55, .74, [120, 100, 80], far=1, h=1).box(0, W, D - .08, D - .02, -.4, .55, TD, far=1).box(-.05, W + .05, D - .32, D - .1, 3.36, 3.6, TD, far=1)
    for u in (.14, 2.42, 4.38, W - .14): f.add('col', u=u, d=D - .2, z0=.74, z1=3.4, r=.1, c=OFF, sq=1)
    for p, q in ((.14, 2.42), (2.42, 4.38)): f.add('rail', p=[[p, D - .2, .74], [q, D - .2, .74]], h=.85, c=OFF, k='wood')
    for u in (.14, W - .14): f.add('rail', p=[[u, .05, .74], [u, D - .2, .74]], h=.85, c=OFF, k='wood')
    f.add('steps', u0=4.55, u1=W - .3, d=D, z=.74, n=4, c='steps', r=.17, t=.28).add('fence', u0=-1.9, u1=4.72, d=4.05, h=.9, c=WHT, k='pick').add('fence', u0=6.08, u1=W, d=4.05, h=.9, c=WHT, k='pick')
    for g, us in ((b.face((-88.62, 17.08), (-88.88, 24.88), z, e, 'cream'), (2.6, 5.5)), (b.face((-95.67, 24.74), (-95.42, 16.84), z, e, 'cream'), (2.4, 5.3))):
        for u in us: g.win(u, 1.95, .8, 1.6, sl=[.06, .08, WHT], c=WHT)
    f.box(1.02, 1.5, -4.4, -3.92, 6.0, 8.5, 'rowbrick', far=1).box(.97, 1.55, -4.45, -3.87, 8.5, 8.6, OFF)
    b.fact('walls', 'grey shingle front, cream stucco sides', TAX, .8).fact('floors', '1 and a half', TAX, .95).fact('roof', 'gable to the street, dark shingles', AER, .9).fact('window grid', 'two windows in the gable; two windows and a door on the porch', TAX, .8).fact('porch', 'full width, white posts and balusters', TAX, .8).fact('front fence', 'white pickets', TAX, .7).fact('measurements', 'finished example, branch claude/loving-newton-omph9z', EX, .8)

@house('12g', 3357950)
def _(b):                                                 # its garage at the back of the lot, light metal roof
    b.c = [206, 202, 190]; b.fact('roof', 'light standing-seam metal', AER, .85).fact('walls and doors', 'drawn by the city generator', RULE, .3, True)

# ------------------------------------------------------------------ 140 Lawrence Avenue (filed as 134): apartments of 1980. Window grid from the finished example, colour from a later photo
@house(14, 3127901)
def _(b):
    ft = .3048; b.c = MATS['b140'][2]; z = 13.72; x0, x1 = -80.2, -35.1; W = x1 - x0; TOP = 56.2 * ft; BRZ = [58, 54, 50]; LT, DL = [206, 204, 194], [120, 112, 100]
    bays = [3.4, 14.6, 27.0, 38.2, 51.5, 62.0, 71.5, 81.2, 92.0, 102.2, 111.8, 122.6, 133.4, 144.4]; bright = {6: {2, 3, 4, 5, 8, 9, 10, 12, 13, 14}, 5: {2, 3, 4, 5, 6, 8, 10, 11, 12, 14}, 4: {1, 2, 3, 4, 5, 11, 14}, 3: {1, 2, 4, 6, 8, 9, 11}, 2: {1, 2, 4, 10, 12}, 1: set()}; ent = (82.6, 101.6)
    f = b.face((x1, 29.0), (x0, 28.82), z, TOP, 'b140'); U = lambda q: W - q * ft; ww, wh = 5.4 * ft, 4.5 * ft
    for fl in range(1, 7):
        head = (8.0 + 8.8 * (fl - 1)) * ft
        for i, s in enumerate(bays, 1):
            if fl == 1 and ent[0] - 3 < s < ent[1] + 3: continue
            u = min(max(U(s), ww/2 + .06), W - ww/2 - .06); f.win(u, head - wh, ww, wh, t='sl', c=BRZ, D=.14, sl=[.05, .06, [150, 144, 132]]).add('ptac', u=u, z=head - wh - 1.62 * ft, c=LT if i in bright[fl] else DL)
    e0, e1 = U(ent[1]), U(ent[0]); m = (e0 + e1) / 2; f.door(m, .15, e1 - e0, 2.47, 'glass', n=6, c=BRZ, fc=BRZ, D=.25)
    f.box(e0 - .37, e1 + .37, 0, 2.56, 2.74, 3.44, [62, 54, 48], far=1, h=1).box(e0 - .4, e1 + .4, 0, 2.6, 3.44, 3.5, [150, 140, 126]).box(e0 - .37, e1 + .37, .02, 2.56, -.3, .15, 'steps', h=1)
    for u in (e0 + .1, e1 - .1): f.box(u - .22, u + .22, 2.1, 2.5, 0, 2.74, 'b140', h=1, far=1)
    f.box(-.3, W + .3, 0, .3, TOP - 3.7 * ft, TOP, 'fas', far=1).box(-.34, W + .34, -.2, .36, TOP, TOP + .07, [150, 142, 130], far=1)
    for X in (-73.1, -63.1, -51.0, -41.4): f.box(x1 - X - .45, x1 - X + .45, .3, .95, TOP + .1, TOP + .28, [206, 206, 200])     # floodlights along the roof edge (2000s photo, 2024 aerial)
    for p, q in ((.6, e0 - .9), (e1 + .9, W - .3)): f.box(p, q, .8, .92, -.3, .17, 'steps').add('hedge', u0=p, u1=q, d0=.15, d1=.78, h=.75, c=[70, 90, 50])
    g = b.west(x0, 28.82, 8.6, z, TOP, 'b140')
    for k in range(5): g.win((34.6 + 36.2) / 2 * ft, (46.4 - 8.8 * k) * ft, 1.6 * ft, 5 * ft, **({'t': 'gb'} if k < 4 else {'t': 'pic', 'dk': 1}))
    g.door(31 * ft, .03, 4.4 * ft, 7.5 * ft, 'panel', c=[62, 56, 52], fc=BRZ).win(38.4 * ft, 2.4 * ft, 1.6 * ft, 5 * ft, t='pic', dk=1).box(-.3, g.l, 0, .3, TOP - 3.7 * ft, TOP, 'fas', far=1).box(-.3, g.l, -.2, .36, TOP, TOP + .07, [150, 142, 130], far=1)
    r = b.face((-80.2, 8.6), (x1 - .02, 8.9), z, TOP, 'b140')
    for fl in range(1, 7):
        for i, q in enumerate(bays, 1): u = min(max(q * ft, ww/2 + .06), r.l - ww/2 - .06); h_ = (8.0 + 8.8 * (fl - 1)) * ft; r.win(u, h_ - wh, ww, wh, t='sl', c=BRZ, D=.14, far=1).add('ptac', u=u, z=h_ - wh - 1.62 * ft, c=LT if (i * 7 + fl * 5) % 9 < 5 else DL, far=1)
    r.box(-.3, r.l + .3, 0, .3, TOP - 3.7 * ft, TOP, 'fas', far=1).box(-.34, r.l + .34, -.2, .36, TOP, TOP + .07, [150, 142, 130], far=1)
    s = b.east(x1, 20.2, 29.0, z, TOP, 'b140'); s.box(0, s.l + .3, 0, .3, TOP - 3.7 * ft, TOP, 'fas', far=1).box(0, s.l + .3, -.2, .36, TOP, TOP + .07, [150, 142, 130], far=1)
    b.fact('walls', 'red-brown brick with a darker roof band', BOS, .9).fact('back', 'the same window grid as the front, partly visible in the photo of 131 Parkville Avenue', TAX, .6).fact('window grid', '14 bays, 6 floors, two-pane sliders 5.4 x 4.5 ft', EX, .85).fact('through-wall air conditioners', 'one under every window', EX, .85).fact('entrance', 'under a dark canopy between bays 8 and 11', EX, .8).fact('west side', 'glass-block stair slits, service door', EX, .85).fact('wall colour', 'red-brown brick (the 1980s photo is yellowed; a 2000s photo shows red-brown)', BOS, .85).fact('roof edge', 'dark band with floodlights', BOS, .85).fact('east side', 'blank brick', BOS, .9).fact('floors', '6', PLU, .98)

# ------------------------------------------------------------------ 154 Lawrence Avenue: the 70th Precinct station house, Washington Hull, 1904-10
@house(21, 3127902)
def _(b):
    b.c = MATS['b154'][2]; z = 13.75; x1, x0 = -6.27, -23.4; W = x1 - x0; H = 16.6; DK = [52, 52, 54]; BLU = [34, 62, 104]; S = MATS['lime'][2]; S2 = [212, 208, 198]
    f = b.lawr(x1, x0, 28.78, z, 0, [[-99, 'granite'], [.85, 'lime']], outline=[[-9, 0, W], [H - .1, 0, W], [H - .1, 5.3, 11.7], [17.3, 5.3, 11.7]]); C = (3.55, 8.52, 13.55)
    def arch(g, u, w, zs, base, **k):                        # round-headed opening: square hole, filled corners, ring of voussoirs
        g.add('spand', u=u, r=w/2, z=zs, c='lime', D=.4).add('arch', u0=u - w/2, u1=u + w/2, z=zs, ri=w/2 - .001, th=.55, d=.07, c='cast')
    for u in (C[0], C[2]): f.win(u, .95, 2.6, 3.05, n=[1, 1.5, 1], mu=.12, gr=[2, 4], t='pic', c=DK, D=.4, dk=1); arch(f, u, 2.6, 2.7, .95)
    f.door(C[1], 1.0, 2.6, 3.0, 'glass', n=3, c=BLU, fc=BLU, tr=1.0, D=.45); arch(f, C[1], 2.6, 2.7, 1.0)
    f.add('rust', u0=0, u1=W, z0=.9, z1=4.85, h=.44, c='lime', holes=[[u - 1.75, u + 1.75, .8, 4.5] for u in C]).box(0, W, 0, .16, 4.86, 5.06, S, far=1).box(0, W, 0, .3, 5.06, 5.26, S2, far=1).box(0, W, 0, .1, .82, .92, S2)
    for u in C:
        f.win(u, 6.5, 1.7, 2.75, n=[1], gr=[2, 1], c=DK, D=.24, dk=1).win(u, 10.45, 1.7, 2.25, gr=[2, 1], c=DK, D=.24, dk=1, ac=[0])
        for zz, h in ((6.5, 2.75), (10.45, 2.25)): f.box(u - 1.14, u - .87, 0, .1, zz - .1, zz + h + .28, S2).box(u + .87, u + 1.14, 0, .1, zz - .1, zz + h + .28, S2).box(u - .87, u + .87, 0, .1, zz + h, zz + h + .28, S2)
        f.box(u - 1.3, u + 1.3, 0, .28, 9.62, 9.82, S2, far=1).box(u - 1.2, u + 1.2, 0, .2, 10.18, 10.36, S2, far=1).box(u - 1.0, u + 1.0, 0, .22, 5.62, 5.76, S2).box(u - 1.05, u + 1.05, 0, .26, 6.32, 6.48, S2, far=1).add('r', p=[u - .86, u - .74, .06, .18, 5.76, 6.32], n=8, st=.23, c=S2)
    for a, c in ((.25, 2.0), (5.15, 6.9), (10.3, 12.0), (15.2, 16.9)): f.box(a, c, 0, .11, 5.26, 13.07, 'lime', far=1).box(a - .06, c + .06, 0, .17, 12.86, 13.1, S2).box(a - .06, c + .06, 0, .17, 5.26, 5.5, S2)
    f.add('corn', u0=0, u1=W, z=14.7, p=[[0, 1.0, -.1, .34, S2], [0, .3, -.78, -.55, S], [0, .2, -1.55, -1.35, S2], [0, .85, -.22, -.1, S]], k=[[.86, .28, .78, -.62, -.12, S], [.86, .16, .34, -1.2, -.6, S2]], ol=1, or_=1, c=S2)
    for a, c, t in ((0, 5.3, H - .1), (5.3, 11.7, 17.3), (11.7, W, H - .1)): f.box(a - .04, c + .04, -.5, .12, t - .2, t + .02, S2, far=1)
    f.box(6.1, 10.9, 0, .06, 15.5, 16.8, S)
    for u in (6.1, 10.95): f.add('med', u=u, z=4.55, r=.42, c=S2, c2=S).box(u - .3, u + .3, 0, .18, 3.9, 4.5, S2)
    f.box(C[1] - 2.3, C[1] + 2.3, .02, .9, -.5, .98, 'granite', h=1).add('steps', u0=C[1] - 2.0, u1=C[1] + 2.0, d=.9, z=.98, n=5, c='granite', r=.18, t=.32)
    for s in (-2.35, 2.35): f.box(C[1] + s - .28, C[1] + s + .28, .5, 1.9, -.5, 1.15, 'granite', h=1).add('col', u=C[1] + s, d=1.5, z0=1.15, z1=3.0, r=.09, c=[38, 66, 58]).add('globe', u=C[1] + s, d=1.5, z=3.22, r=.2, c=[96, 150, 116])
    f.add('flag', u=C[1] + .3, z=6.2)
    # stable wing: small window and tablet, arched carriage door under a curved gable
    x3 = -35.1; w = x0 - x3; g = b.lawr(x0, x3, 28.72, z, 0, [[-99, 'granite'], [.6, 'lime']], outline=[[-9, 0, w], [6.32, 0, w], [6.32, 4.1, 10.1], [6.75, 4.2, 10.0], [7.15, 5.2, 9.0], [7.35, 6.2, 8.0]])
    g.win(1.8, 1.05, 1.0, 1.75, c=DK, D=.25, dk=1).box(1.3, 2.3, 0, .06, 3.85, 4.6, [108, 106, 100]).door(7.3, .45, 2.6, 3.6, 'panel', n=2, c=BLU, fc=BLU, tr=1.35, D=.4); arch(g, 7.3, 2.6, 2.75, 0)
    g.add('rust', u0=0, u1=w, z0=.66, z1=4.85, h=.44, c='lime', holes=[[5.55, 9.05, 0, 4.6], [1.15, 2.45, .9, 4.7]]).box(0, w, 0, .16, 4.86, 5.06, S, far=1).box(0, w, 0, .3, 5.06, 5.26, S2, far=1).box(-.02, 4.1, -.4, .1, 6.2, 6.38, S2, far=1).box(10.1, w + .02, -.4, .1, 6.2, 6.38, S2, far=1).add('arch', u0=4.9, u1=9.3, z=6.5, ri=.85, th=.2, d=.14, c='cast').add('med', u=7.1, z=6.2, r=.4, c=S2, c2=S)
    for u in (4.6, 9.9): g.add('lamp', u=u, z=5.6)
    s = b.east(x1, .7, 28.78, z, H, [[-99, 'granite'], [.85, 'b154']]); L_ = s.l; s.box(L_ - 1.1, L_ + .02, 0, .05, .85, H, 'lime', far=1).box(0, L_, -.35, .1, H - .1, H + .1, S2, far=1).box(0, L_ - 1.1, 0, .08, 4.9, 5.1, S, far=1)
    for u in (3.2, 7.0, 10.8, 14.6, 18.4, 22.2, 25.4):
        for zz, h in ((1.5, 1.9), (6.4, 2.3), (10.4, 2.1)): s.win(u, zz, 1.15, h, c=DK, D=.16, dk=1, sl=[.08, .14, S2], **({'bar': 2} if zz < 2 else {})).box(u - .75, u + .75, 0, .05, zz + h, zz + h + .24, S)
    s.add('fe', u=12.7, hw=2.6, z=6.3, fh=4.0, n=2, g=5.6)
    q = b.west(x0, 22.9, 28.78, z, H, 'b154'); q.box(-.02, 1.1, 0, .05, 6.4, H, 'lime', far=1)
    b.fact('walls', 'grey limestone front, red-brown brick sides, granite base', BOS, .95).fact('window grid', 'three bays: arches below, tall windows with balusters, shorter windows above', BOS, .95).fact('proportions', 'read off the 1902 competition drawing by Washington Hull, scaled to the surveyed width', AIA, .85).fact('cornice', 'bracketed stone cornice, parapet raised in the middle', BOS, .95).fact('entrance', 'blue doors under an arch, five steps, green lamp posts', BOS, .9).fact('stable wing', 'arched carriage door under a curved gable', BOS, .95).fact('east side windows', 'seven a floor', RULE, .35, True).fact('floors', '3', BOS, .98).fact('completed', '1910 (PLUTO says 1933)', BOS, .85)

# ------------------------------------------------------------------ 160 Lawrence Avenue: children's centre; brown brick fins between bands of windows
@house(26, 3127903)
def _(b):
    b.c = MATS['b160'][2]; z = 14.2; H = 13.1; BRZ = [52, 48, 44]
    f = b.lawr(54.4, 6.3, 27.9, z, H, [[-99, 'pan']]); X = [10.4, 15.0, 19.4, 25.7, 28.9, 33.6, 37.7, 42.0, 46.8, 50.7]; us = sorted(54.4 - x for x in X); ed = [0, *us, 48.1]
    for k, u in enumerate(us): w = .95 if abs(54.4 - u - 25.7) < .1 else .42; f.box(u - w, u + w, 0, .75, -.6, H + .12, 'b160', far=1, h=1)
    for a, c in zip(ed, ed[1:]):
        a, c = a + (.42 if a else 0), c - (.42 if c < 48 else 0); w = c - a; m = (a + c) / 2
        if w < 1: continue
        n = max(1, round(w / 1.25)); ent = abs(54.4 - m - 27.3) < 1.2
        for zz in (4.7, 8.9): f.win(m, zz, w - .16, 2.0, n=[1] * n, t='pic', c=BRZ, D=.12, mu=.07)
        if ent: f.door(m, .1, min(w - .1, 2.2), 2.6, 'glass', n=2, c=BRZ, fc=BRZ, D=.2)
        else: f.win(m, .9, w - .16, 1.9, n=[1] * n, t='pic', c=BRZ, D=.12, mu=.07, dk=1)
        for zz in (3.35, 7.55, 11.7): f.box(a, c, 0, .06, zz, zz + .7, [140, 136, 126])
    f.box(0, 48.1, -.3, .3, H - .3, H + .02, [92, 74, 60], far=1)
    for x0, x1, y in ((3.93, 6.3, 27.0), (54.4, 57.0, 27.3)): g = b.lawr(x1, x0, y, z, H, 'b160'); g.box(-.02, g.l + .02, -.3, .1, H - .02, H + .12, [92, 74, 60], far=1)
    for (X_, y0, y1, d) in ((6.3, 27.0, 27.9, 'w'), (54.4, 27.3, 28.0, 'e')): (b.west if d == 'w' else b.east)(X_, y0, y1, z, H, 'b160')
    r = b.park(4.0, 57.1, 8.85, z, H, 'b160')
    for k in range(11):
        u = 2.4 + k * 4.75
        if u > 52: break
        r.box(u - .38, u + .38, 0, .6, -.6, H + .1, 'b160', far=1)
        if k < 10:
            for zz in (1.2, 5.0, 9.1): r.win(u + 2.37, zz, 3.4, 1.8, n=[1, 1, 1], t='pic', c=BRZ, mu=.07)
    f.box(54.4 - 30.5, 54.4 - 24.6, .76, 2.4, 2.95, 3.25, [70, 62, 56], far=1, h=1).add('sign', p=[54.4 - 30.2, 54.4 - 24.9, 2.4, 2.44, 2.98, 3.22], c=[36, 74, 120])
    b.fact('walls', 'dark brown brick fins with window bands and grey panels between them', TAX, .6).fact('fins', 'ten along the street, about 4.5 m apart', AER, .85).fact('floors', '3 (city height 13 m; PLUTO says 2)', CITY, .7).fact('window grid', 'one window band a floor between the fins', TAX, .5).fact('entrance', 'between the two wide-set fins near the middle', RULE, .35, True).fact('use', "children's treatment centre and preschool", 'facilities', .95).fact('name board', 'blank blue strip, wording not known', RULE, .15, True)

# ------------------------------------------------------------------ 184 Lawrence Avenue: one-storey garage
@house(36, 3127904)
def _(b):
    b.c = MATS['p186'][2]; z = 14.0; H = 4.85; f = b.lawr(79.5, 65.4, 29.8, z, H, 'b186'); g_ = [84, 82, 78]
    f.door(3.3, .02, 4.2, 3.4, 'roll', c=[78, 76, 72], D=.3).door(8.6, .02, 3.6, 3.2, 'roll', c=[96, 92, 86], D=.3).door(12.2, .05, 1.0, 2.15, 'panel', c=[70, 70, 72]).box(0, f.l, 0, .08, 3.7, 4.3, g_, far=1).box(-.03, f.l + .03, -.3, .08, H - .02, H + .12, [150, 146, 136], far=1)
    for u in (3.3, 8.6): f.add('lamp', u=u, z=3.62)
    w = b.west(65.4, 15.5, 29.8, z, H, [[-99, 'p186']]); w.box(0, w.l, -.3, .05, H - .02, H + .1, [150, 146, 136], far=1); e = b.east(79.5, 26.85, 29.8, z, H, 'b186'); e.box(0, e.l, -.3, .05, H - .02, H + .1, [150, 146, 136], far=1)
    b.fact('walls', 'dark brown brick front, light painted west side', TAX, .75).fact('garage door', 'wide dark roll-down at the left', TAX, .75).fact('second door', 'smaller roll-down and a steel door at the right', RULE, .35, True).fact('floors', '1', TAX, .98)

# ------------------------------------------------------------------ 190-196 Lawrence Avenue: three brick apartment houses of 1931, one design
def flats(b, x1, x0, door_left, base_door, seen, conf):
    b.c = MATS['b190'][2]; z = 13.6; W = x1 - x0; v = (lambda q: q) if door_left else (lambda q: W - q); S = MATS['cast'][2]; DL = [96, 88, 72]; k = W / 7.05
    # low arched parapet, stepped as short straight pieces
    P = [(.0, 11.1), (.14, 11.3), (.3, 11.62), (.5, 11.74), (.7, 11.62), (.86, 11.3), (1, 11.1)]; o = [[-9, 0, W], [11.1, 0, W], [11.3, .14 * W, .86 * W], [11.62, .3 * W, .7 * W], [11.74, .46 * W, .54 * W]]
    f = b.lawr(x1, x0, 26.77, z, 0, [[-99, 'cast'], [1.4, 'b190']], outline=o)
    for (a, za), (c, zc) in zip(P, P[1:]): f.add('q', p=[[a * W, .07, za - .02], [c * W, .07, zc - .02], [c * W, .07, zc + .12], [a * W, .07, za + .12]], c=S).add('q', p=[[a * W, .07, za + .12], [c * W, .07, zc + .12], [c * W, -.28, zc + .12], [a * W, -.28, za + .12]], c=S)
    us = [q * k for q in (1.15, 2.78, 4.33, 5.92)]
    for zz, h in ((5.55, 1.68), (8.48, 1.55)):
        for u in us:
            f.win(v(u), zz, .8, h, c=[214, 210, 198], D=.12).box(v(u) - .46, v(u) + .46, 0, .04, zz + h + .02, zz + h + .14, DL)
            for s in (-1, 1): f.box(v(u) + s * .52 - .08, v(u) + s * .52 + .08, 0, .05, zz + h + .02, zz + h + .2, S)
            f.box(v(u) - .1, v(u) + .1, 0, .05, zz + h + .3, zz + h + .52, S)
    f.box(0, W, 0, .07, 5.2, 5.42, S, far=1).box(0, W, 0, .07, 8.28, 8.42, S, far=1).box(0, W, 0, .08, 1.42, 1.66, S, far=1)
    for u, w in ((3.06 * k, .95), (6.28 * k, .85)): f.win(v(u), 2.2, w, 1.85, n=[1], c=[70, 66, 60], D=.12, sl=[.08, .1, S]).box(v(u) - w/2 - .1, v(u) + w/2 + .1, 0, .04, 4.07, 4.2, DL).win(v(u), .72, .8, .6, dk=1, bar=2)
    f.door(v(1.0 * k), 1.25, 1.22, 2.75, 'glass', c=base_door, fc=[60, 48, 38], tr=.55, D=.35).box(v(1.0 * k) - .85, v(1.0 * k) - .62, 0, .08, 1.2, 4.3, S).box(v(1.0 * k) + .62, v(1.0 * k) + .85, 0, .08, 1.2, 4.3, S).box(v(1.0 * k) - .85, v(1.0 * k) + .85, 0, .14, 4.05, 4.4, S)
    f.box(v(1.0 * k) - .85, v(1.0 * k) + .85, 0, .5, -.5, 1.23, 'steps', h=1).add('steps', u0=v(1.0 * k) - .7, u1=v(1.0 * k) + .7, d=.5, z=1.23, n=5, c='steps', r=.18, t=.27)
    for s in (-.76, .76): f.box(v(1.0 * k) + s - .1, v(1.0 * k) + s + .1, .5, 1.75, -.5, .95, 'cast', h=1)
    f.add('fe', u=v(3.55 * k), hw=1.9, z=5.45, fh=3.0, n=2, g=5.0, pt=.8).add('lamp', u=v(1.0 * k), z=4.7)
    for u, zz in ((1.96 * k, 10.75), (3.55 * k, 11.05), (5.15 * k, 10.75)): f.box(v(u) - .09, v(u) + .09, 0, .04, zz, zz + .22, S)
    lab = seen == TAX; b.fact('walls', 'yellow-grey brick with cast-stone bands and blocks', seen, conf, not lab).fact('floors', '3 over a cellar', seen, .95).fact('window grid', 'four windows on both upper floors, two at ground level', seen, conf, not lab).fact('parapet', 'low arch', seen, conf, not lab).fact('fire escape', 'on the front, floors 2 and 3', seen, conf, not lab).fact('entrance', 'at the ' + ('left' if door_left else 'right') + ', five steps up', TAX, .75)
@house(39, 3127905)
def _(b): flats(b, 86.5, 79.5, False, [104, 70, 44], TAX, .65); b.west(79.5, 5.6, 26.77, 13.6, 11.1, [[-99, 'b190']])
house(40, 3127906)(lambda b: flats(b, 93.67, 86.5, True, [92, 62, 42], TAX, .85))
@house(41, 3127907)
def _(b): flats(b, 100.42, 93.67, False, [170, 100, 56], TAX, .7); b.east(100.42, 20.1, 26.77, 13.6, 11.1, [[-99, 'b190']])

# ------------------------------------------------------------------ 200-202 Lawrence Avenue: 1901 frame pair with three-sided bays upstairs
def frame3(b, x1, x0, bay_left, up, low, trim, cor, zs, seen):
    b.c = MATS[up][2]; z = 13.6; W = x1 - x0; H = 12.6; f = b.lawr(x1, x0, 28.78, z, H, [[-99, low], [4.75, up]]); v = (lambda q: q) if bay_left else (lambda q: W - q); zb0, z2, h2, z3, h3, zt = zs; B0, B1 = .5, 4.05; D = .62; s = .62; TW = dict(c=trim, sl=[.08, .1, trim])
    u0, u1 = sorted((v(B0), v(B1))); pts = [(u0, 0), (u0 + s, D), (u1 - s, D), (u1, 0)]; X = lambda u: x1 - u
    for (a, da), (c, dc) in zip(pts, pts[1:]):               # the bay is three walls of its own
        g = b.face((X(a), 28.78 + da), (X(c), 28.78 + dc), z, H, up, outline=[[zb0, 0, math.hypot(c - a, dc - da)], [H, 0, math.hypot(c - a, dc - da)]]); g.hang = 1; m = g.l / 2; w = min(1.35, g.l - .16)
        g.win(m, z2, w, h2, **TW).win(m, z3, w, h3, **TW, **({'ac': [0]} if g.l > 1.5 and up == 'sh200' else {}))
        g.add('corn', u0=-.06, u1=g.l + .06, z=zt, p=[[0, .4, .5, .85, cor], [0, .16, -.3, .5, cor], [0, .22, -.42, -.3, trim]], k=[[.4, .12, .34, .05, .5, cor]], c=cor)
    f.add('poly', d=[[*q] for q in pts], z=zb0, c=MATS[up][2], down=1).add('poly', d=[[*q] for q in pts], z=H, c=[120, 116, 110])
    q0, q1 = sorted((v(4.05), v(W))); f.win((q0 + q1) / 2, z2, .82, h2 - .1, **TW).win((q0 + q1) / 2, z3, .82, h3 - .2, **TW).add('corn', u0=q0, u1=q1, z=zt, p=[[0, .4, .5, .85, cor], [0, .16, -.3, .5, cor], [0, .22, -.42, -.3, trim]], k=[[.4, .12, .34, .05, .5, cor]], c=cor)
    a, c = sorted((v(0), v(.5))); f.add('corn', u0=a, u1=c, z=zt, p=[[0, .4, .5, .85, cor], [0, .16, -.3, .5, cor], [0, .22, -.42, -.3, trim]], c=cor)
    return f, v, W
@house(42, 3127908)
def _(b):
    f, v, W = frame3(b, 108.0, 101.95, False, 'sh200', 'dk200', WHT, [220, 220, 206], (5.15, 5.85, 2.05, 9.3, 2.05, 11.75), TAX)
    f.win(v(2.65), 2.6, 1.45, 1.2, n=[1], gr=[2, 2], t='pic', c=WHT, sl=[.06, .08, WHT]).door(W - .78, 1.15, 1.05, 2.3, 'panel', c=[206, 180, 92], fc=[92, 80, 60]).box(0, W, 0, .16, 4.72, 4.98, [96, 78, 60], far=1)
    f.box(W - 1.45, W - .1, 0, .7, -.5, 1.13, 'steps', h=1).add('steps', u0=W - 1.4, u1=W - .15, d=.7, z=1.13, n=4, c='steps', r=.18, t=.27); g = b.west(101.95, 15.5, 28.78, 13.6, 12.6, 'whiteside')
    b.fact('walls', 'brown-red shingle upstairs, dark stucco at ground level, white trim', TAX, .8).fact('floors', '3', TAX, .95).fact('window grid', 'three-sided bay and one single window on both upper floors', TAX, .85).fact('cornice', 'light, bracketed, following the bay', TAX, .8).fact('door', 'yellow, at the right', TAX, .6)
@house(43, 3127909)
def _(b):
    f, v, W = frame3(b, 113.95, 108.0, True, 'v202', 'v202', [128, 130, 120], [64, 82, 66], (4.4, 5.05, 2.1, 8.45, 1.85, 10.6), TAX)
    f.door(2.6, .1, 3.0, 2.5, 'roll', c=[84, 84, 78], D=.15).door(5.35, .2, .95, 2.2, 'panel', c=[176, 176, 172]).box(0, W, 0, .14, 3.5, 3.8, [84, 86, 78], far=1); g = b.east(113.95, 15.7, 28.78, 13.6, 12.6, 'whiteside')
    b.fact('walls', 'grey-green siding, white east side', TAX, .8).fact('floors', '3', TAX, .95).fact('window grid', 'three-sided bay and one single window on both upper floors', TAX, .85).fact('cornice', 'dark green, bracketed, following the bay', TAX, .8).fact('garage door', 'at ground level', TAX, .55)

# ------------------------------------------------------------------ 716 Ocean Parkway: six-storey apartment house of 1931
@house(49, 3127912)
def _(b):
    b.skip = [3]                                          # the city model repeats the roof under the bulkhead
    b.c = MATS['b716'][2]; z = 13.4; H = 21.1; DL = [150, 124, 90]; WHTE = [214, 210, 198]; heads = [3.55, 6.62, 9.88, 13.05, 16.15, 19.1]
    f = b.face((105.8, -27.4), (115.4, -6.0), z, H, 'b716'); L_ = f.l
    cols = [(2.7, 1.7), (4.4, .9), (6.1, .9), (7.7, .9), (9.6, .9), (11.5, 1.0), (13.5, 1.0), (15.5, 1.1), (17.4, .95), (20.2, 1.65)]
    def grid(g, cols, hs=heads, lo=1.8, trim=True):
        for i, h in enumerate(hs):
            for u, w in cols: g.win(u, h - lo, w, lo, n=[1, 1] if w > 1.5 else [1], c=WHTE, D=.12, sl=[.06, .09, [206, 196, 172]], **({'ac': [0]} if (int(u * 7) + i * 3) % 7 == 0 else {})).box(u - w/2 - .1, u + w/2 + .1, 0, .025, h, h + .2, DL)
        if trim: g.box(0, g.l, 0, .05, 4.05, 4.25, [200, 186, 154], far=1).box(0, g.l, 0, .04, 19.62, 19.8, DL, far=1).box(-.02, g.l + .02, -.32, .07, H - .02, H + .14, [204, 194, 170], far=1)
    grid(f, [c for c in cols if not 8.3 < c[0] < 14], heads[:2], trim=False); grid(f, cols, heads[2:]); f.win(9.6, 4.82, .9, 1.8, c=WHTE).win(11.5, 4.82, 1.0, 1.8, c=WHTE).win(13.4, 4.82, .9, 1.8, c=WHTE)
    # white two-storey portico over the entrance
    f.door(11.3, .45, 1.9, 2.75, 'glass', n=2, c=[60, 50, 44], fc=WHT, tr=.6, D=.35).win(9.4, 1.6, .9, 1.7, c=WHTE).win(13.2, 1.6, .9, 1.7, c=WHTE).box(8.0, 14.4, 0, 2.2, 6.95, 7.5, WHT, far=1, h=1).box(7.85, 14.55, 0, 2.35, 7.5, 7.66, WHT, far=1).box(8.0, 14.4, .02, 2.2, -.6, .42, 'steps', h=1).add('steps', u0=9.8, u1=12.8, d=2.2, z=.42, n=2, c='steps', r=.17, t=.32)
    for u in (8.35, 10.1, 12.5, 14.05): f.add('col', u=u, d=1.9, z0=.42, z1=6.95, r=.22, c=WHT)
    for u, s in ((0, 1), (L_, -1)): f.add('quoin', u=u, s=s, z0=0, z1=19.6, h=.42, w1=.6, w2=.4, c=[178, 152, 116], c2='q716')
    j = b.face((115.4, -6.0), (114.3, -5.5), z, H, 'b716'); g = b.face((114.3, -5.5), (116.4, -.7), z, H, 'b716'); grid(g, [(2.0, 1.75)]); g.add('fe', u=2.2, hw=1.9, z=heads[1] - 1.95, fh=3.12, n=5, g=4.6, pt=.9)
    p = b.park(94.2, 105.8, -27.45, z, H, 'b716'); grid(p, [(1.7, .95), (4.2, 1.65), (7.2, 1.65), (9.9, .95)]); q = b.park(76.1, 88.4, -27.62, z, H, 'b716'); grid(q, [(1.6, .95), (4.4, 1.65), (7.9, 1.65), (10.7, .95)])
    for r in (p, q): r.add('fe', u=6.0 if r is p else 6.15, hw=2.4, z=heads[1] - 1.95, fh=3.12, n=5, g=4.6, pt=.9)
    for s, y0, us in ((b.east(88.4, -27.62, -21.6, z, H, 'b716'), 0, (1.7, 4.3)), (b.west(94.2, -27.45, -22.3, z, H, 'b716'), 0, (1.4, 3.7)), (b.park(89.5, 94.0, -18.25, z, H, 'b716'), 0, (1.2, 3.3))): grid(s, [(u, .95) for u in us], trim=False)
    f.add('hedge', u0=.6, u1=7.6, d0=1.0, d1=1.8, h=.9, c=[70, 90, 50]).add('hedge', u0=14.9, u1=L_ - .5, d0=1.0, d1=1.8, h=.9, c=[70, 90, 50])
    b.fact('walls', 'tan brick with darker quoins at the corners', TAX, .85).fact('floors', '6', TAX, .98).fact('window grid, parkway side', 'about ten windows a floor; the left third is hidden behind trees', TAX, .7).fact('entrance', 'two-storey white portico with four columns', TAX, .75).fact('north wing', 'set back 1.3 m, one wide window a floor with fire escape', TAX, .85).fact('Parkville Avenue side and court', 'four windows a floor on each wing, fire escapes in the middle', RULE, .35, True)

# ------------------------------------------------------------------ newer apartment houses without a usable photo
@house(47, 3127911)
def _(b):
    b.c = MATS['b47'][2]; z = 13.6; H = 28.5; BR = [58, 60, 62]
    steps = [((116.4, -.7), (117.7, -.6), 0), ((117.7, -.6), (117.7, 2.8), 1), ((117.7, 2.8), (119.1, 2.8), 0), ((119.05, 2.8), (119.05, 5.95), 1), ((119.05, 5.95), (120.35, 6.0), 0), ((120.35, 6.0), (120.35, 8.6), 1), ((120.35, 8.6), (121.75, 8.6), 0), ((121.75, 8.6), (121.75, 12.3), 1)]
    for p, q, wide in steps:
        f = b.face(p, q, z, H, [[-99, 's85'], [3.3, 'b47']]); w = f.l
        for k in range(8):
            zz = 3.95 + (k - 1) * 3.12
            if k == 0: (f.door(w/2, .5, 1.8, 2.5, 'glass', n=2, c=BR, fc=BR) if p == (117.7, -.6) else f.win(w/2, .8, min(w - .5, 2.2), 1.9, n=[1, 1] if w > 2 else [1], t='pic', c=BR)); continue
            if wide: f.win(w/2, zz, min(w - .7, 2.4), 2.0, n=[1, 1.2, 1] if w > 3 else [1, 1], t='pic', c=BR, D=.14).add('ptac', u=w/2, z=zz - .5, c=[150, 150, 148])
            else: f.box(0, w, 0, .05, zz - .62, zz - .5, [120, 122, 122], far=1)
        f.box(-.02, w + .02, -.25, .06, H - .05, H + .1, [120, 122, 122], far=1)
    b.fact('floors', '8', PLU, .95).fact('outline', 'steps back along the parkway in four slices', CITY, .95).fact('walls', 'light brick over a stone base', RULE, .25, True).fact('window grid', 'one wide window a floor in each slice', RULE, .25, True)
@house(7501, 3390869)
def _(b):
    b.c = MATS['b702'][2]; z = 13.8; BR = [214, 210, 202]
    def g(p, q, top, n, m='b702', ground=True):
        f = b.face(p, q, z, top, [[-99, 's85'], [3.2, m]]); w = f.l; fl = int((top - 3.2) / 3.0)
        for k in range(n):
            u = w * (k + .5) / n; W_ = min(1.7, w / n - .5)
            for j in range(fl): f.win(u, 3.95 + j * 3.0, W_, 1.6, n=[1, 1] if W_ > 1.3 else [1], c=BR, sl=[.05, .08, OFF]).add('ptac', u=u, z=3.95 + j * 3.0 - .5, c=[176, 170, 160])
            if ground: f.win(u, .9, W_, 1.8, n=[1, 1] if W_ > 1.3 else [1], t='pic', c=BR)
        f.box(-.02, w + .02, -.25, .07, top - .3, top + .05, OFF, far=1)
    for p, q, top in (((123.6, 15.5), (124.8, 15.5), 24.6), ((124.8, 15.5), (124.8, 18.3), 24.6), ((124.8, 18.3), (126.4, 18.4), 24.6), ((126.4, 18.4), (127.2, 22.1), 24.6), ((127.2, 22.1), (127.7, 24.6), 27.3), ((127.8, 25.1), (128.8, 24.7), 21.7), ((128.8, 24.7), (129.8, 27.0), 21.7), ((130.1, 27.6), (130.8, 27.3), 15.4), ((130.8, 27.3), (132.0, 30.0), 15.4)): g(p, q, top, 1 if math.dist(p, q) > 2 else 0)
    g((121.4, 29.95), (115.2, 29.95), 24.6, 2); g((123.9, 29.95), (121.4, 29.95), 21.7, 1); g((129.5, 30.0), (123.9, 29.95), 19.2, 2); g((132.0, 30.0), (129.5, 30.0), 15.4, 1)
    b.fact('floors', '8, stepping down toward Ocean Parkway', CITY, .95).fact('walls', 'red-brown brick over a stone base', RULE, .3, True).fact('window grid', 'paired windows with through-wall air conditioners', RULE, .3, True)
