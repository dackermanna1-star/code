# Fit-out of the villa. exec'd by house.py (shares its namespace).
CL = lambda n: np.load(f'{W}/cloth_{n}.npz')
def put(model, x, y, z, ry=0, s=1, static=True, mv=False, label=None, tint=None, cbox=True, **k):
    PLACE.append(dict(m=model, p=[x, y, z], ry=round(ry, 4), s=s, room=B.room, mv=mv, st=static and not mv, label=label, tint=tint, c=cbox, **k))
def item(model, x, y, z, ry=0, s=1, label=None, **k): ITEMS.append(dict(m=model, p=[x, y, z], ry=round(ry, 4), s=s, room=B.room, label=label, **k))
def part(id, ty, pivot, axis, amt, label, **k): PARTS[id] = dict(ty=ty, pivot=list(map(float, pivot)), axis=axis, amt=amt, label=label, room=B.room, **k); B.part = id
def end(): B.part = None
def at(x, y, z, ry=0, s=1): B.xf = ((x, y, z), ry, s)
def off(): B.xf = None
def rcol(x, z, w, d, y0, y1, ry=0): COL.append([round(x, 3), round((y0 + y1) / 2, 3), round(z, 3), w / 2, round((y1 - y0) / 2, 3), d / 2, round(ry, 4)])
FR = {'+z': 0, '+x': math.pi / 2, '-z': math.pi, '-x': -math.pi / 2}
nid = [0]
def cabinet(x, z, face, w, h, d, y, mat, cols, rows, ty='door', top=None, plinth=.08, live=True, handle=None, label=None, carc=None):
    """Cabinet whose back sits at (x,z) centre, opening towards `face`. rows: list of row heights fractions."""
    ry = FR[face]; carc = carc or mat; at(x, y, z, ry); g = .0015; t = .018; y0 = plinth
    if plinth: B.box('black_plastic', (-w / 2 + .01, 0, .02), (w / 2 - .01, plinth, d - .05), .002)
    B.box(carc, (-w / 2, y0, 0), (-w / 2 + t, h, d - .021), .001, grain='y'); B.box(carc, (w / 2 - t, y0, 0), (w / 2, h, d - .021), .001, grain='y'); B.box(carc, (-w / 2, h - t, 0), (w / 2, h, d - .021), .001); B.box(carc, (-w / 2, y0, 0), (w / 2, y0 + t, d - .021), .001)
    B.quad(carc, (-w / 2, y0, .004), (w, 0, 0), (0, h - y0, 0), kind='P'); B.quad(carc, (w / 2, y0, .001), (-w, 0, 0), (0, h - y0, 0)); fw = w / cols; tot = sum(rows); yy = y0
    for r in rows:
        fh = (h - y0) * r / tot
        for c in range(cols):
            a0 = -w / 2 + c * fw; nid[0] += 1; id = f'{ty}{nid[0]}'
            if c and ty == 'door': B.box(carc, (a0 - t / 2, yy, .01), (a0 + t / 2, yy + fh, d - .03), .001, kind='P')
            o = rot_y(np.array([[a0 + g if c % 2 == 0 else a0 + fw - g, yy, d]]), ry)[0] + (x, y, z)
            if live: part(id, 'hinge' if ty == 'door' else 'slide', o, [0, (-1 if c % 2 == 0 else 1), 0] if ty == 'door' else rot_y(np.array([0., 0, 1]), ry).round(3).tolist(), 1.75 if ty == 'door' else min(.42, d * .7), label or ('Cabinet' if ty == 'door' else 'Drawer'), snd=ty)
            B.box(mat, (a0 + g, yy + g, d - .02), (a0 + fw - g, yy + fh - g, d), .0015, grain='y' if ty == 'door' else 'x')
            if handle:
                if ty == 'door': hx = a0 + fw - .035 if c % 2 == 0 else a0 + .035; cy = yy + fh * (.5 if fh > 1 else .85 if y < .5 else .2); B.tube(handle, [(hx, cy - .07, d), (hx, cy - .07, d + .022), (hx, cy - .062, d + .028), (hx, cy + .062, d + .028), (hx, cy + .07, d + .022), (hx, cy + .07, d)], .0045, 6)
                else: m = a0 + fw / 2; hl = min(.12, fw * .3); cy = yy + fh - .035; B.tube(handle, [(m - hl, cy, d), (m - hl, cy, d + .022), (m - hl + .008, cy, d + .028), (m + hl - .008, cy, d + .028), (m + hl, cy, d + .022), (m + hl, cy, d)], .0045, 6)
            if ty == 'drawer':
                ix0, ix1, iy, dd = a0 + .02, a0 + fw - .02, yy + .02, min(.45, d - .06); ih = min(.16, fh * .7); k0 = B.kind; B.kind = 'P'
                for q in (((ix0, iy, d - .02 - dd), (ix1, iy + .012, d - .02)), ((ix0, iy, d - .02 - dd), (ix0 + .012, iy + ih, d - .02)), ((ix1 - .012, iy, d - .02 - dd), (ix1, iy + ih, d - .02)), ((ix0, iy, d - .02 - dd), (ix1, iy + ih, d - .008 - dd))): B.box('oak', *q, .001)
                B.kind = k0
            end()
        yy += fh
        if ty == 'door' and fh > 1: 
            for q in (.3, .55, .78): B.box(carc, (-w / 2 + t, y0 + fh * q, .01), (w / 2 - t, y0 + fh * q + .018, d - .04), .001, kind='P')
    if top: B.box(top, (-w / 2 - (.0 if w > 3 else .008), h, 0), (w / 2 + .008, h + .03, d + .015), .003)
    off(); c = rot_y(np.array([0, 0, d / 2]), ry) + (x, 0, z); rcol(c[0], c[2], w, d, y, y + h + (.03 if top else 0), ry)
def plate(x, y, z, face, ty='outlet'):
    at(x, y, z, FR[face]); B.box('white_plastic', (-.042, -.042, 0), (.042, .042, .007), .003)
    if ty == 'outlet':
        for s in (-1, 1): B.cyl('black_plastic', (0, 0, 0), .0001, .0001, 4) if 0 else B.box('black_plastic', (s * .0095 - .0028, -.0028, .006), (s * .0095 + .0028, .0028, .0074), .0002)
        t = np.linspace(0, 2 * math.pi, 17); B.surf('white_plastic', np.array([np.stack([r * np.cos(t), r * np.sin(t), np.full(17, zz)], -1) for r, zz in ((.021, .0072), (.021, .0066), (.0001, .0066))]), 3, 17)
    off()
SW = {}
def switch(rm, x, y, z, face):
    r0 = B.room; room(rm); at(x, y, z, FR[face]); B.box('white_plastic', (-.042, -.042, 0), (.042, .042, .007), .003); off(); part('sw_' + rm + str(len(SW)), 'switch', (x, y, z), [0, 0, 0], 0, 'Light switch', target=rm); at(x, y, z, FR[face]); B.box('white_plastic', (-.022, -.03, .006), (.022, .03, .012), .002); off(); end(); SW[len(SW)] = rm; room(r0)
def cable(path, r=.0028, mat='white_plastic'):
    p = np.array(path, float); t = np.linspace(0, 1, len(p)); u = np.linspace(0, 1, len(p) * 7)
    def cr(k): # Catmull-Rom through the control points
        s = min(int(k * (len(p) - 1)), len(p) - 2); f = k * (len(p) - 1) - s; a, b, c, d = p[max(s - 1, 0)], p[s], p[s + 1], p[min(s + 2, len(p) - 1)]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    B.tube(mat, [cr(k) for k in u], r, 5)
def spot(x, y, z, w=9, trim=True):
    if trim: B.lathe('white_plastic', [(.034, -.001), (.046, -.004), (.05, 0)], (x, y, z), 14, flip=True); B.lathe('emit_warm', [(.0001, .0), (.034, .0)], (x, y - .0015, z), 14, flip=True, kind='P')
    LIGHT.append(dict(k='spot', room=B.room, p=[x, y - .03, z], w=w))
def spots(n, xs, zs, w=9):
    room(n); y = R[n][4] + R[n][5]; [spot(x, y, z, w) for x in xs for z in zs]
def bulb(x, y, z, r=.04, w=14): LIGHT.append(dict(k='point', room=B.room, p=[x, y, z], r=r, w=w))
def cloth(n, x, y, z, ry, mat, uvs=1.0, s=1):
    if not os.path.exists(f'{W}/cloth_{n}.npz'): print('missing cloth', n); return
    c = CL(n); P = c['P']; nu, nv = P.shape[:2]; t = float(c['t']); u, v = np.meshgrid(np.linspace(0, float(c['w']), nu), np.linspace(0, float(c['l']), nv), indexing='ij'); uv = np.stack([u, v], -1); q = P.reshape(-1, 3); i = (np.arange(nu - 1)[:, None] * nv + np.arange(nv - 1)).ravel(); I = np.stack([i, i + nv + 1, i + nv, i, i + 1, i + nv + 1], -1); N = smooth_normals(q, I)
    if N[:, 1].mean() < 0: N = -N; I = I[:, ::-1]
    edge = np.minimum.reduce([u.ravel(), v.ravel(), float(c['w']) - u.ravel(), float(c['l']) - v.ravel()]); th = t * np.clip(edge / (t * 1.6 + 1e-6), 0, 1) ** .5; at(x, y, z, ry, s)
    Q = q + N * th[:, None]; I2 = I; B.emit(mat, Q, smooth_normals(Q, I2), uv.reshape(-1, 2), I2); B.emit(mat, q - N * .002, -N, uv.reshape(-1, 2), I2[:, ::-1]); off()

# =========================================================== foyer / halls
room('foyer')
put('coffee_table_round_01', 15, 0, 3.1, .3, 1.1); put('antique_ceramic_vase_01', 15, .54, 3.1, .4, 1.25)
at(18.62, 0, 1.75, FR['-x']); B.box('walnut_dark', (-.8, .78, -.2), (.8, .82, .18), .004, grain='x'); [B.box('brass', (s * .74 - .012, 0, d - .012), (s * .74 + .012, .78, d + .012), .002) for s in (-1, 1) for d in (-.17, .15)]; B.box('brass', (-.74, .12, -.17), (.74, .135, .15), .002); off(); rcol(18.62, 1.75, .4, 1.6, 0, .82)
put('ornate_mirror_01', 18.88, 1.75, 1.75, FR['-x'], 1.7, cbox=False); put('brass_vase_02', 18.6, .82, 1.15, 0, .8); put('horse_statue_01', 18.62, .82, 2.3, -1.3, 1.1); item('round_spectacles', 18.6, .845, 1.6, -1, 1, 'Glasses')
B.box('rug_grey', (13.9, 0, .5), (16.1, .012, 1.9), .004)
put('pachira_aquatica_01', 11.8, 0, .7, 0, .85, cbox=False) if 0 else put('potted_plant_01', 11.75, 0, .75, .8, 1.15); put('Ottoman_01', 12.2, 0, 5.2, .2, .95, mv=True, label='Ottoman')
put('fancy_picture_frame_01', 11.11, 1.55, 3.05, FR['+x'], 1.9, cbox=False) if 0 else None
for k in range(5):  # cluster pendant
    x, z = 15 + .42 * math.cos(k * 2.4) * (k * .3), 3.1 + .42 * math.sin(k * 2.4) * (k * .3); y = 2.05 + .16 * k; B.lathe('emit_warm', [(.0001, -.075), (.045, -.062), (.07, -.025), (.072, .015), (.05, .058), (.02, .074)], (x, y, z), 20, kind='P'); B.cyl('brass', (x, y + .066, z), .022, .05, 14); B.tube('black_plastic', [(x, y + .1, z), (x, 3.38, z)], .003, 5); bulb(x, y, z, .075, 16)
B.lathe('brass', [(.0001, 0), (.3, 0), (.3, .02), (.0001, .02)], (15, 3.37, 3.1), 32)
spots('foyer', (12.6, 17.4), (1.4, 4.7)); switch('foyer', 16.95, 1.15, .1, '+z'); plate(12.4, .3, .1, '+z')
spots('hallw', (9.5,), (4.6,)); room('hallw'); put('hanging_picture_frame_03', 9.5, 1.6, 3.3, 0, 1.6, cbox=False)
for i, x in enumerate((21.5, 24.5, 27.5, 30.5, 33.5)): spots('halle', (x,), (5,), 7)
room('halle'); put('hanging_picture_frame_02', 25.2, 1.6, 4.1, 0, 1.6, cbox=False); put('fancy_picture_frame_02', 30.6, 1.62, 4.1, 0, 1.3, cbox=False); put('marble_bust_01', 34.5, .98, 4.42, -.4, 1.1); B.box('marble_white', (34.3, 0, 4.22), (34.7, .98, 4.62), .006); rcol(34.5, 4.42, .4, .4, 0, 1.5); switch('halle', 19.35, 1.15, 5.9, '-z')
# =========================================================== living
room('living')
FX, FZ0, FZ1 = 8.62, 8.85, 11.35; ch = A.alloc(FZ1 - FZ0 + 1.2, 6.5)
for o, eu, n, l0 in (([FX, 0, FZ1], [0, 0, FZ0 - FZ1], [1, 0, 0], .55), ([8.1, 0, FZ0], [FX - 8.1, 0, 0], [0, 0, -1], 0), ([FX, 0, FZ1], [8.1 - FX, 0, 0], [0, 0, 1], .6 + FZ1 - FZ0)):
    e = np.array(eu, float); L = np.linalg.norm(e)
    for a0, a1, y0, y1, hole in cells(0, L, 0, 6.5, [dict(a0=.55, a1=1.95, y0=.42, y1=.95)] if n[0] else []):
        if hole: continue
        P = np.array([np.array(o) + e / L * a + [0, y, 0] for a, y in ((a0, y0), (a1, y0), (a1, y1), (a0, y1))]); I = [0, 1, 2, 0, 2, 3] if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), n) > 0 else [0, 2, 1, 0, 3, 2]; ua = np.array([a0, a1, a1, a0]); B.emit('stone_wall', P, [n] * 4, np.stack([ua + l0 * 3, P[:, 1]], -1), I, chart=ch, L=np.stack([ua + l0, P[:, 1]], -1), kind='L')
z0, z1 = FZ0 + .55, FZ1 - .55; B.box('black_metal', (8.12, .40, z0 - .02), (FX + .012, .42, z1 + .02), .002); [B.box('black_metal', (8.12, .42, z), (FX + .012, .95, z + .02), .002) for z in (z0 - .02, z1)]; B.box('black_metal', (8.12, .95, z0 - .02), (FX + .012, .97, z1 + .02), .002); B.quad('black_metal', (8.14, .42, z1), (0, 0, z0 - z1), (0, .53, 0)); B.box('black_metal', (8.3, .42, z0 + .1), (8.46, .45, z1 - .1), .004)
part('fireplace', 'toggle', (FX, .7, (z0 + z1) / 2), [0, 0, 0], 0, 'Fireplace', act='fire', box=[.2, .55, 1.4]); B.quad('fire', (8.38, .44, z1 - .12), (0, 0, z0 - z1 + .24), (0, .34, 0), kind='P', seg=.1); end(); LIGHT.append(dict(k='fire', room='living', p=[8.5, .6, (z0 + z1) / 2], w=30))
col(8.1, 0, FZ0, FX, 6.5, FZ1); B.box('marble_black', (8.6, .28, FZ0 + .2), (9.0, .34, FZ1 - .2), .006, seg=.3); put('brass_candleholders', 8.82, .34, FZ0 + .55, 1.3, .55); put('ceramic_vase_03', 8.82, .34, FZ1 - .5, .3); put('ceramic_vase_01', 8.78, .34, FZ1 - .68, .3, .8)
B.box('rug', (10.0, 0, 8.0), (15.0, .022, 12.2), .008, seg=.35)
def sofa(x, z, ry, segs, mat, back=True, arm=(1, 1), dep=1.02):
    """Low modular sofa. segs = seat widths."""
    at(x, 0, z, ry); W0 = sum(segs); aw = .24; tot = W0 + aw * sum(arm); x0 = -tot / 2; a0 = x0
    B.box('walnut_dark', (x0 + .06, .05, .08), (-x0 - .06, .1, dep - .08), .003); [B.box('black_metal', (sx * (tot / 2 - .14) - .02, 0, d - .02), (sx * (tot / 2 - .14) + .02, .06, d + .02), .002) for sx in (-1, 1) for d in (.14, dep - .14)]
    B.cushion(mat, (0, .19, dep / 2), (tot, .2, dep), .03, .003, .002, 14)
    if arm[0]: B.cushion(mat, (x0 + aw / 2, .33, dep / 2), (aw, .5, dep + .01), .055, .012, .004, 12)
    if arm[1]: B.cushion(mat, (-x0 - aw / 2, .33, dep / 2), (aw, .5, dep + .01), .055, .012, .004, 12)
    B.cushion(mat, (0, .42, .12), (tot - .02 - aw * sum(arm), .62, .22), .06, .01, .004, 12); sx = x0 + aw * arm[0]
    for i, w in enumerate(segs): B.cushion(mat, (sx + w / 2, .375, .23 + (dep - .23) / 2 + .005), (w - .008, .19, dep - .235), .055, .022, .006, 14, seed=i); B.cushion(mat, (sx + w / 2, .66, .285), (w - .02, .46, .2), .085, .035, .010, 14, seed=i + 9, tilt=-.20); sx += w
    off(); c = rot_y(np.array([0, 0, dep / 2]), ry) + (x, 0, z); rcol(c[0], c[2], tot, dep, 0, .62, ry)
sofa(14.55, 10.1, FR['-x'], (1.05, 1.05, 1.05), 'linen'); sofa(12.1, 7.45, 0, (1.0, 1.0), 'linen')
for p, m, t in (((14.0, .62, 11.35), 'linen_rust', .5), ((14.02, .62, 10.95), 'linen_white', -.2), ((14.0, .62, 8.85), 'linen_blue', .4), ((11.3, .62, 7.98), 'linen_rust', .1), ((12.95, .62, 7.98), 'linen_grey', -.1)):
    at(*p, (FR['-x'] if p[0] > 13.5 else 0) + t * .3); B.cushion(m, (0, 0, 0), (.46, .44, .10), .05, .055, .012, 15, tilt=-.42, seed=3); off()
cloth('sofathrow', 14.72, .02, 9.9, FR['-x'], 'linen_grey', s=.86)
put('modern_coffee_table_02', 11.9, .02, 9.95, .05, 1.15); put('chess_set', 11.72, .447, 9.82, .3, .8, cbox=False); item('Camera_01', 12.15, .447, 10.2, 2.2, 1, 'Camera'); put('ceramic_vase_04', 12.25, .447, 9.75, 0, .7, cbox=False)
put('modern_arm_chair_01', 10.6, .02, 12.0, 2.55, mv=True, label='Armchair'); put('side_table_tall_01', 14.75, 0, 12.2, .2, .8, mv=True, label='Side table'); put('pachira_aquatica_01', 18.9, 0, 14.3, 2.3, .01, cbox=False) if 0 else None
put('potted_plant_02', 17.8, 0, 14.35, .8, 1.5); put('potted_plant_01', 8.75, 0, 14.95 - .6, 2, 1.3) if 0 else None; item('book_encyclopedia_set_01', 0, 0, 0) if 0 else None
def floorlamp(x, z, ry=0, w=22):
    at(x, 0, z, ry); B.lathe('black_metal', [(.0001, 0), (.15, 0), (.15, .018), (.02, .026), (.0001, .026)], (0, 0, 0), 28); t = np.linspace(0, 1, 16); B.tube('black_metal', [(0, 1.55 * min(1, k * 1.35) + .22 * math.sin(max(0, k - .74) / .26 * math.pi / 2), .62 * (1 - math.cos(max(0, k - .74) / .26 * math.pi / 2))) for k in t], .010, 8); B.lathe('black_metal', [(.015, .16), (.05, .15), (.15, .02), (.152, 0), (.146, .003), (.045, .143), (.0001, .148)], (0, 1.57, .62), 28, flip=True); off(); p = rot_y(np.array([0, 1.63, .62]), ry) + (x, 0, z); B.lathe('emit_warm', [(.0001, -.03), (.03, -.015), (.033, .015), (.0001, .05)], p, 14, kind='P'); bulb(*p, .035, w); rcol(x, z, .3, .3, 0, 1.6)
floorlamp(15.3, 8.35, -2.4)
for x in (10.6, 14, 17.4): spots('living', (x,), (8, 13), 40)
switch('living', 18.7, 1.15, 6.1, '+z'); plate(9.0, .3, 6.1, '+z')
# ring chandelier in the double height
for k, (r, y) in enumerate(((.95, 4.6), (.68, 4.95), (.42, 5.25))):
    t = np.linspace(0, 2 * math.pi, 57); cx, cz = 13 + .15 * k, 10.2 - .1 * k; B.surf('brass', np.array([[(cx + q * math.cos(a), y + h, cz + q * math.sin(a)) for a in t] for q, h in ((r - .02, 0), (r - .02, .05), (r + .02, .05), (r + .02, 0))]), 4, 57, flip=True); B.surf('emit_warm', np.array([[(cx + q * math.cos(a), y, cz + q * math.sin(a)) for a in t] for q in (r - .02, r + .02)]), 2, 57, kind='P', flip=True)
    for a in (0, 2.1, 4.2): B.tube('black_metal', [(cx + r * math.cos(a), y + .05, cz + r * math.sin(a)), (cx, 6.68, cz)], .0015, 4)
    for a in range(6): bulb(cx + r * math.cos(a * 1.047), y - .02, cz + r * math.sin(a * 1.047), .05, 9)
# floating stair along the east wall
SX0, SX1 = 18.62, 19.88
for i in range(19):
    y, z = UP * (i + 1) / 20, 12.9 - .3 * i; B.box('oak', (SX0, y - .065, z - .33), (SX1, y, z), .005, grain='x', seg=.3); col(SX0, y - .065, z - .33, SX1, y, z); LIGHT.append(dict(k='step', room='living', p=[19.8, y - .1, z - .15], w=1.2)) if i % 3 == 1 else None
ch = A.alloc(1.3, 1.25); P = np.array([[SX0, UP, 7.2], [19.9, UP, 7.2], [19.9, UP, 6.1], [SX0, UP, 6.1]], float); B.emit('oak_floor', P, [[0, 1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [SX0, 6.1], kind='L'); B.box('trim', (SX0, 3.36, 6.1), (19.9, UP - .001, 7.2), .003); FLO.append([SX0, 6.0, 20, 7.2, UP]); col(SX0, 3.36, 6.1, 19.9, UP, 7.2)
for i in range(6):   # sloped glass guard
    a, b = i / 6 + .003, (i + 1) / 6 - .003; f = lambda k: (18.58, UP * k + .02, 12.9 - 5.7 * k); p, q = np.array(f(a)), np.array(f(b)); B.emit('glass', [p, q, q + [0, 1.0, 0], p + [0, 1.0, 0]], [[-1, 0, 0]] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 2, 1, 0, 3, 2], kind='P')
B.tube('walnut', [(18.58, 1.05, 12.9), (18.58, UP + 1.03, 7.2), (18.58, UP + 1.03, 6.05)], .022, 10); EXTRA['ramp'] = [SX0, 7.2, SX1, 12.9, UP, 0]; COL.append([18.56, 2.9, 10.05, .03, 2.9, 2.85, 0]) if 0 else None
for i in range(10): k = i / 10 + .05; col(18.54, UP * k - .2, 12.9 - 5.7 * (k + .05), 18.6, UP * k + 1.05, 12.9 - 5.7 * (k - .05))
balustrade(18.58, 7.2, 18.58, 6.05, UP, 'living', 'walnut')
# =========================================================== dining
room('dining'); at(4.1, 0, 6.75, 0); t = np.linspace(0, 2 * math.pi, 73); e = .62; ox, oz = 1.45 * np.sign(np.cos(t)) * np.abs(np.cos(t)) ** e, .6 * np.sign(np.sin(t)) * np.abs(np.sin(t)) ** e
prof = [(0.0001, .735), (.9, .735), (.985, .742), (1, .75), (1, .758), (.997, .762), (.3, .762), (.0001, .762)]; B.surf('marble_white', np.array([np.stack([ox * k, np.full(73, y), oz * k], -1) for k, y in prof]), len(prof), 73, uvs=np.array([np.stack([ox * k, oz * k], -1) for k, y in prof]), flip=True)
for s in (-1, 1): B.lathe('walnut_dark', [(.26, 0), (.26, .02), (.17, .25), (.15, .45), (.2, .735)], (s * .72, 0, 0), 26, sx=1, sz=.9)
off(); rcol(4.1, 6.75, 2.8, 1.1, 0, .762)
for i, x in enumerate((3.15, 4.1, 5.05)): put('dining_chair_02', x, 0, 7.62, math.pi + .05 * (i - 1), mv=True, label='Dining chair'); put('dining_chair_02', x, 0, 5.88, .06 * (1 - i), mv=True, label='Dining chair')
put('dining_chair_02', 6.0, 0, 6.75, -math.pi / 2, mv=True, label='Dining chair'); put('dining_chair_02', 2.2, 0, 6.75, math.pi / 2, mv=True, label='Dining chair')
put('wooden_bowl_01', 4.1, .762, 6.75, .3, 1.15, cbox=False); [item(m, 4.1 + dx, .80 + dy, 6.75 + dz, r, 1, l) for m, dx, dy, dz, r, l in (('food_apple_01', -.05, 0, .03, 1, 'Apple'), ('food_pomegranate_01', .05, 0, -.03, 2, 'Pomegranate'), ('food_lime_01', .03, .01, .07, 0, 'Lime'), ('food_apple_01', -.02, .03, -.07, 4, 'Apple'))]
put('modern_wooden_cabinet', .4, 0, 5.75, FR['+x'], 1.0); put('hanging_picture_frame_01', .1, 1.75, 5.75, FR['+x'], 1.55, cbox=False); put('brass_vase_03', .42, .68, 4.9, 0, 1.3); put('ceramic_vase_02', .42, .68, 6.55, 0, 1.1); put('tea_set_01', .42, .68, 5.8, FR['+x'], .75, cbox=False)
for x in (3.2, 4.1, 5.0): put('modern_ceiling_lamp_01', x, 2.23, 6.75, 0, 1.0, cbox=False); bulb(x, 1.74 + .75, 6.75, .15, 26)
spots('dining', (1.6, 6.6), (5, 8.7)); switch('dining', 7.9, 1.15, 6.15, '-x'); plate(3, .3, 4.1, '+z'); put('potted_plant_01', 7.35, 0, 9.0, 1.2, 1.1)
# =========================================================== kitchen
room('kitchen'); K = 'walnut'
cabinet(.1, 10.0, '+x', .6, 2.35, .62, 0, K, 1, [1], handle='brass'); cabinet(.1, 11.13, '+x', .66, 2.35, .62, 0, K, 1, [.62, .4], 'drawer', live=False) if 0 else None
# fridge: steel, with a lit interior
at(.1, 0, 10.79, FR['+x']); fw, fh, fd = .92, 2.35, .62
for q in (((-fw / 2, 0, 0), (-fw / 2 + .04, fh, fd - .06)), ((fw / 2 - .04, 0, 0), (fw / 2, fh, fd - .06)), ((-fw / 2, fh - .3, 0), (fw / 2, fh, fd - .06)), ((-fw / 2, 0, 0), (fw / 2, .78, fd - .06))): B.box('steel', *q, .002)
k0 = B.kind; B.kind = 'P'; x0, x1, y0, y1, zb, zf = -fw / 2 + .04, fw / 2 - .04, .78, fh - .3, .04, fd - .06
B.quad('lacquer', (x0, y0, zb), (x1 - x0, 0, 0), (0, y1 - y0, 0)); B.quad('lacquer', (x0, y0, zf), (0, 0, zb - zf), (0, y1 - y0, 0)); B.quad('lacquer', (x1, y0, zb), (0, 0, zf - zb), (0, y1 - y0, 0)); B.quad('lacquer', (x0, y0, zf), (x1 - x0, 0, 0), (0, 0, zb - zf)); B.quad('emit_cool', (x0 + .05, y1 - .005, zb + .05), (x1 - x0 - .1, 0, 0), (0, 0, .2))
for yy in (1.12, 1.45, 1.76): B.box('glass', (x0, yy, zb), (x1, yy + .008, zf - .06), .001)
B.kind = k0; off()
for hs, id in ((1, 'fridgeL'), (-1, 'fridgeR')):
    o = rot_y(np.array([-hs * fw / 2, 0, fd]), FR['+x']) + (.1, 0, 10.79); part(id, 'hinge', o, [0, -hs, 0], 1.9, 'Fridge', snd='fridge', act='fridge'); at(.1, 0, 10.79, FR['+x']); a, b = sorted((-hs * fw / 2, -hs * .002)); B.box('steel', (a, .785, fd - .06), (b, fh, fd), .004, seg=.3); B.box('white_plastic', (a + .03, .82, fd - .075), (b - .03, fh - .3, fd - .058), .004, kind='P'); hx = -hs * .035; B.tube('steel', [(hx, 1.1, fd), (hx, 1.1, fd + .045), (hx, 1.12, fd + .05), (hx, 1.88, fd + .05), (hx, 1.9, fd + .045), (hx, 1.9, fd)], .009, 8); off(); end()
for i, y in enumerate((.02, .40)): o = np.array([.1 + fd, y, 10.79]); part('freezer%d' % i, 'slide', o, [1, 0, 0], .4, 'Freezer drawer', snd='fridge'); at(.1, 0, 10.79, FR['+x']); B.box('steel', (-fw / 2, y + .003, fd - .06), (fw / 2, y + .375, fd), .004, seg=.3); B.tube('steel', [(-.3, y + .33, fd), (-.3, y + .33, fd + .045), (-.28, y + .33, fd + .05), (.28, y + .33, fd + .05), (.3, y + .33, fd + .045), (.3, y + .33, fd)], .009, 8); off(); end()
rcol(.41, 10.79, fd, fw, 0, fh); [item(m, .35 + dx, y, 10.79 + dz, r, 1, l) for m, dx, y, dz, r, l in (('lemon', .02, 1.51, .2, 0, 'Lemon'), ('food_avocado_01', .03, 1.46, -.12, 1, 'Avocado'), ('carrot_cake', 0, 1.128, .12, 0, 'Carrot cake'), ('lemon', .1, 1.51, .12, 1, 'Lemon'))]; put('jug_01', .32, 1.128, 10.6, 0, .95, cbox=False)
# oven tower + tall units beyond the pantry door
cabinet(.1, 13.2, '+x', .62, 2.35, .62, 0, K, 1, [1], handle='brass'); at(.1, 0, 13.84, FR['+x']); B.box(K, (-.31, 0, 0), (.31, .7, .6), .002, grain='y'); B.box(K, (-.31, 1.78, 0), (.31, 2.35, .62), .002, grain='y'); [B.box('black_metal', (s * .31, .7, 0), (s * .295, 1.78, .6), .001) for s in (-1, 1)]; B.box('black_glass', (-.295, 1.32, .02), (.295, 1.76, .61), .004); B.box('steel', (-.29, 1.24, .02), (.29, 1.31, .612), .003); [B.cyl('steel', (0, 0, 0), .0001, .0001, 4) if 0 else None]
B.kind = 'P'; B.quad('black_metal', (-.28, .72, .1), (.56, 0, 0), (0, .5, 0)); B.quad('black_metal', (-.28, .72, .6), (0, 0, -.5), (0, .5, 0)); B.quad('black_metal', (.28, .72, .1), (0, 0, .5), (0, .5, 0)); B.quad('black_metal', (-.28, .72, .6), (.56, 0, 0), (0, 0, -.5)); [B.tube('chrome', [(-.27, .95, z), (.27, .95, z)], .002, 4) for z in np.linspace(.14, .56, 9)]; B.kind = 'V'; off()
part('oven', 'hinge', (.72, .72, 13.84), [0, 0, -1], 1.35, 'Oven', snd='oven', act='oven'); at(.1, 0, 13.84, FR['+x']); B.box('black_glass', (-.295, .715, .58), (.295, 1.235, .62), .004); B.tube('steel', [(-.24, 1.18, .62), (-.24, 1.18, .66), (-.22, 1.18, .665), (.22, 1.18, .665), (.24, 1.18, .66), (.24, 1.18, .62)], .008, 8); off(); end(); rcol(.41, 13.84, .62, .62, 0, 2.35)
# counter run on the north wall
cabinet(2.3, 9.6, '+z', 2.9, .9, .62, 0, K, 4, [.35, .5], 'drawer', 'marble_white', handle='brass'); cabinet(2.3, 9.6, '+z', 2.9, .75, .36, 1.5, K, 4, [1], 'door', plinth=0, handle='brass')
room('kitchen'); B.box('marble_white', (.85, .93, 9.6), (3.75, 1.5, 9.612), .001, seg=.3); B.box('emit_cove', (.9, 1.494, 9.7), (3.7, 1.4995, 9.73), .0005, kind='P'); LIGHT.append(dict(k='strip', room='kitchen', a=[.9, 1.48, 9.75], b=[3.7, 1.48, 9.75], w=16))
put('vintage_electric_kettle', 1.1, .93, 9.88, .5); put('wooden_cutting_board', 3.2, .93, 9.95, .15, 1.2, cbox=False); item('croissant', 3.15, .975, 9.95, .5, 1, 'Croissant'); item('croissant', 3.27, .975, 10.0, 2, 1, 'Croissant'); put('wooden_spoon', 2.95, .955, 10.05, 1, 1, cbox=False) if 0 else None; put('ceramic_vase_02', 1.5, .93, 9.82, 0, .8, cbox=False)
# espresso machine
part('espresso', 'toggle', (2.2, 1.15, 9.9), [0, 0, 0], 0, 'Espresso machine', act='coffee', box=[.32, .4, .4]); B.box('steel', (2.02, .95, 9.68), (2.38, 1.3, 10.02), .008, seg=.1); B.box('black_plastic', (2.03, .93, 9.68), (2.37, .95, 10.12), .004); B.box('steel', (2.02, 1.2, 9.68), (2.38, 1.33, 10.12), .01, seg=.1); B.cyl('chrome', (2.2, 1.145, 10.08), .034, .055, 18); B.tube('black_plastic', [(2.2, 1.165, 10.1), (2.2, 1.15, 10.24)], .012, 8, caps=True); B.tube('chrome', [(2.34, 1.2, 10.09), (2.345, 1.1, 10.11), (2.33, 1.02, 10.13)], .004, 6); B.lathe('chrome', [(.0001, .008), (.022, .008), (.022, 0)], (2.1, 1.33, 9.9), 16); end(); item('ceramic_pot', 2.2, .952, 10.09, 0, .11, 'Espresso cup') if 0 else None
# island with waterfall marble, hob, sink
IX0, IX1, IZ0, IZ1 = 2.55, 3.65, 10.95, 13.95
B.box('marble_white', (IX0, .90, IZ0), (IX1, .95, IZ1), .004, seg=.25); [B.box('marble_white', (IX0, 0, z), (IX1, .90, z + .05), .003, seg=.3) for z in (IZ0, IZ1 - .05)]; rcol((IX0 + IX1) / 2, (IZ0 + IZ1) / 2, IX1 - IX0, IZ1 - IZ0, 0, .95)
B.box('slats', (3.29, 0, IZ0 + .05), (3.3, .9, IZ1 - .05), .001); [B.box('slats', (3.3, .0, z), (3.322, .9, z + .028), .002, grain='y', seg=.5) for z in np.arange(IZ0 + .06, IZ1 - .06, .048)]
B.xf = None; n0 = len(COL); cabinet(3.28, (IZ0 + IZ1) / 2, '-x', IZ1 - IZ0 - .1, .90, .70, 0, K, 5, [.35, .5], 'drawer', handle='brass'); del COL[n0:]
B.box('black_glass', (2.68, .95, 12.75), (3.2, .956, 13.6), .002, seg=.2); t = np.linspace(0, 2 * math.pi, 33)
for z, x, r in ((12.96, 2.94, .1), (13.38, 2.94, .1)): B.surf('white_plastic', np.array([np.stack([x + q * np.cos(t), np.full(33, .9566), z + q * np.sin(t)], -1) for q in (r, r + .0025)]), 2, 33, flip=True)
B.kind = 'P'; sx0, sx1, sz0, sz1 = 2.7, 3.12, 11.3, 11.95; B.box('steel', (sx0, .9502, sz0), (sx1, .952, sz1), .0005); B.quad('black_metal', (sx0 + .01, .9525, sz1 - .01), (sx1 - sx0 - .02, 0, 0), (0, 0, sz0 - sz1 + .02)); B.kind = 'V'
part('ktap', 'toggle', (3.22, 1.1, 11.62), [0, 0, 0], 0, 'Kitchen tap', act='water', box=[.2, .45, .15], out=[2.97, 1.16, 11.62], sink=.955); B.cyl('brass', (3.24, .95, 11.62), .026, .05, 18); th = np.linspace(0, math.pi, 13); B.tube('brass', [(3.24, .98, 11.62), (3.24, 1.2, 11.62)] + [(3.105 + .135 * math.cos(a), 1.2 + .135 * math.sin(a), 11.62) for a in th] + [(2.97, 1.17, 11.62)], .011, 10, caps=True); B.tube('brass', [(3.24, 1.0, 11.62), (3.24, 1.02, 11.7)], .006, 8, caps=True); end()
[put('bar_chair_round_01', 4.05, 0, z, -math.pi / 2 + .1 * i, .92, mv=True, label='Bar stool') for i, z in enumerate((11.5, 12.45, 13.4))]; put('wine_bottles_01', 3.45, .95, 11.1, -1.2, 1, cbox=False) if 0 else None; put('pot_enamel_01', 2.94, .958, 13.38, .7, 1.15, cbox=False); put('potted_plant_04', 3.4, .95, 11.15, 1); item('bananas', 3.35, .99, 12.4, .8, 1, 'Bananas', v=0)
for z in (11.6, 12.45, 13.3): B.lathe('black_metal', [(.012, .2), (.03, .18), (.12, .02), (.122, 0), (.116, .003), (.028, .172), (.0001, .178)], (3.15, 1.75, z), 26, flip=True); B.tube('black_plastic', [(3.15, 1.93, z), (3.15, 3.4, z)], .003, 5); B.lathe('emit_warm', [(.0001, .02), (.03, .035), (.03, .07), (.0001, .1)], (3.15, 1.76, z), 14, kind='P', flip=False); bulb(3.15, 1.79, z, .03, 18)
spots('kitchen', (1.4, 5.8), (11.2, 13.8), 11); switch('kitchen', 7.9, 1.15, 11.45, '-x'); plate(3.9 - .3, 1.1, 9.61, '+z')
room('kitchen'); put('round_wooden_table_01', 6.0, 0, 13.0, .2, .8); put('painted_wooden_chair_01', 6.05, 0, 12.2, .1, mv=True, label='Chair'); put('potted_plant_02', 7.4, 0, 14.4, 2, 1.1)
# =========================================================== powder room, laundry, garage
def basin(x, y, z, face, r=.2, tap='brass', id=None, mat='ceramic'):
    ry = FR[face]; at(x, y, z, ry); B.lathe(mat, [(.0001, .015), (.10, .016), (r * .8, .05), (r - .008, .125), (r, .13), (r + .004, .125), (r * .84, .04), (.09, 0), (.0001, 0)], (0, 0, 0), 30, sz=.8, power=2.6, flip=False); B.lathe('chrome', [(.0001, .019), (.02, .019), (.021, .016)], (0, 0, 0), 14); off()
    q = lambda *a: rot_y(np.array(a, float), ry) + (x, y, z); id = id or 'tap%d' % len(PARTS); part(id, 'toggle', q(0, .16, -r - .02), [0, 0, 0], 0, 'Tap', act='water', box=[.16, .3, .2], out=q(0, .2, -.03).tolist(), sink=y + .03); at(x, y, z, ry); th = np.linspace(0, math.pi / 2, 8); B.cyl(tap, (0, 0, -r - .03), .022, .012, 16); B.tube(tap, [(0, 0, -r - .03), (0, .2, -r - .03)] + [(0, .2 + .03 * math.sin(a), -r + .0 - .03 * math.cos(a)) for a in th] + [(0, .23, -.04), (0, .205, -.03)], .010, 10, caps=True); B.tube(tap, [(.0, .11, -r - .03), (.05, .12, -r - .03)], .005, 6, caps=True); off(); end()
def toilet(x, z, face):
    at(x, 0, z, FR[face]); B.lathe('ceramic', [(.0001, .02), (.13, .02), (.15, .1), (.185, .33), (.19, .39), (.182, .40), (.15, .385), (.11, .25), (.0001, .2)], (0, 0, .33), 30, sz=1.32, power=2.4); B.box('ceramic', (-.17, .06, 0), (.17, .39, .2), .02); off(); o = rot_y(np.array([0, .405, .1]), FR[face]) + (x, 0, z); part('toilet%d' % len(PARTS), 'hinge', o, rot_y(np.array([-1., 0, 0]), FR[face]).round(3).tolist(), 1.6, 'Toilet lid', snd='lid', act='flush'); at(x, 0, z, FR[face]); B.lathe('white_plastic', [(.0001, .02), (.17, .02), (.188, .012), (.19, 0), (.0001, 0)], (0, .405, .33), 30, sz=1.3, power=2.4); off(); end(); at(x, 0, z, FR[face]); B.box('chrome', (-.12, .98, -.0), (.12, 1.14, .012), .003); off(); c = rot_y(np.array([0, 0, .3]), FR[face]) + (x, 0, z); rcol(c[0], c[2], .4, .6, 0, .42, FR[face])
def towelrail(x, y, z, face, mat='terry', w=.55):
    at(x, y, z, FR[face]); B.tube('brass', [(-w / 2, 0, 0), (-w / 2, 0, .07), (w / 2, 0, .07), (w / 2, 0, 0)], .008, 8); n = 15; pr = [(.082, -.62)] + [(.082 - .001 * i, -.62 + .62 * i / 8) for i in range(1, 9)] + [(.070, .012), (.058, 0)] + [(.056, -.45 * i / 6) for i in range(1, 7)]; u = np.linspace(-w * .36, w * .36, n); P = np.array([[(a, yy, zz + (.008 * math.sin(a * 23) + .005 * math.sin(a * 51 + 1)) * min(1, -yy * 3) * (1 if zz > .065 else -.6)) for zz, yy in pr] for a in u]); B.surf(mat, P, n, len(pr)); B.surf(mat, P - [0, 0, .004], n, len(pr), flip=True); off()
room('powder'); B.box('walnut_dark', (9.3, .62, .1), (10.7, .80, .58), .004, grain='x'); B.box('marble_white', (9.3, .80, .1), (10.7, .83, .6), .004); rcol(10, .34, 1.4, .48, .5, .83); basin(10.35, .83, .36, '+z', .19); put('potted_plant_04', 9.55, .83, .3, 0, 1.0); item('bleach_bottle', 9.8, .1, .3) if 0 else None
B.box('black_metal', (9.92, 1.15, .1), (10.78, 2.3, .118), .003) if 0 else B.box('mirror', (10.32, 1.1, .1), (10.9 - .05, 2.2, .112), .003); toilet(9.75, 3.1, '-z'); towelrail(8.95, 1.45, 3.1, '-z'); spots('powder', (9.4, 10.4), (1.7,), 8); switch('powder', 10.9, 1.15, 2.4, '-x')
room('laundry'); cabinet(5.6, .1, '+z', 3.4, .9, .62, 0, 'lacquer', 4, [1], 'door', 'marble_white', handle='brass'); cabinet(5.6, .1, '+z', 3.4, .75, .36, 1.5, 'lacquer', 4, [1], 'door', plinth=0, handle='brass'); basin(6.6, .93, .42, '+z', .2, 'steel'); B.box('tile_white', (3.9, .93, .1), (7.3, 1.5, .11), .001)
for i, nm in enumerate(('Washing machine', 'Dryer')):
    x = 3.05 - i * 0 + (0 if i == 0 else 0); z = .1; yy = i * .87; B.box('white_plastic', (2.72, yy + .01, .1), (3.32, yy + .86, .7), .01, seg=.2); t = np.linspace(0, 2 * math.pi, 41); rg = lambda r, zz: np.stack([3.02 + r * np.cos(t), yy + .42 + r * np.sin(t), np.full(41, zz)], -1); B.kind = 'P'; B.surf('steel', np.array([rg(.17, .701), rg(.165, .45), rg(.0001, .4)]), 3, 41); B.kind = 'V'; B.surf('chrome', np.array([rg(.17, .7), rg(.175, .712), rg(.185, .712), rg(.19, .7)]), 4, 41, flip=True); B.box('black_glass', (3.05, yy + .74, .699), (3.27, yy + .82, .703), .001); B.surf('chrome', np.array([np.stack([2.83 + q * np.cos(t), yy + .78 + q * np.sin(t), np.full(41, zz)], -1) for q, zz in ((.0001, .73), (.028, .73), (.03, .7))]), 3, 41, flip=False)
    part('washer%d' % i, 'hinge', (2.83, yy + .42, .72), [0, -1, 0], 1.9, nm, snd='washer', act='washer'); B.surf('black_plastic', np.array([rg(.2, .705), rg(.2, .735), rg(.17, .745), rg(.15, .74)]), 4, 41, flip=True); B.surf('black_glass', np.array([rg(.15, .738), rg(.12, .745), rg(.0001, .75)]), 3, 41, flip=True); end()
rcol(3.02, .4, .6, .6, 0, 1.75); put('wicker_basket_01', 4.4, .93, .4, .2, 1.3); item('all_purpose_cleaner', 5.2, .93, .3, .4, 1, 'Detergent'); item('bleach_bottle', 5.45, .93, .28, -.3, 1, 'Bleach'); put('plastic_broom', 7.7, 0, 3.7, 2.5, 1, cbox=False); put('painted_wooden_bench', 5.0, 0, 3.6, math.pi); at(4.95, .47, 3.55, .1); [B.cushion('terry', (0, .04 + .055 * i, 0), (.42 - .01 * i, .05, .3), .02, .006, .004, 8, seed=i) for i in range(4)]; off()
spots('laundry', (2, 4.4, 6.6), (2.2,), 10); switch('laundry', 2.35, 1.15, 3.9, '-z'); room('laundry'); cable([(3.4, .3, .12), (3.45, .1, .2), (3.36, .05, .15), (3.3, .2, .12)]); plate(3.42, .3, .1, '+z')
room('garage'); put('covered_car', -4.0, 0, 3.9, 0, 1.12); put('metal_tool_chest', -.5, .86, 4.6, FR['-x'], 1.0); B.box('steel', (-.85, 0, 3.7), (-.12, .86, 6.8), .004); B.box('oak', (-.9, .86, 3.6), (-.1, .9, 6.9), .004) if 0 else None; rcol(-.48, 5.25, .74, 3.1, 0, .87); put('tool_cart', -1.0, 0, 7.4, .2, 1); item('Drill_01', -.55, .87, 5.4, .5, 1.3, 'Cordless drill'); put('metal_toolbox', -.5, .86, 6.2, -1.4, 1.2); put('steel_frame_shelves_01', -6.55, 0, 4.0, FR['+x'], .1); put('cardboard_box_01', -6.5, 0, 6.6, .3, 1.4); put('cardboard_box_01', -6.4, 0, 7.2, 1.2, 1.1); put('old_tyre', -6.6, .3, 1.2, FR['+x'] , 1.05, cbox=False); put('old_tyre', -6.42, .3, 1.25, FR['+x'] + .1, 1.05, cbox=False); put('wooden_ladder', -2.0, 0, 7.6, .1, 1.2); put('korean_fire_extinguisher_01', -.4, 0, 3.35, -1.2, .9, cbox=False); item('football', -2.4, .11, 6.4, 0, 1, 'Football', v=0)
[B.box('stucco', (-6.4 + .02, .55 * i + .01, .08), (-1.0, .55 * (i + 1) - .008, .13), .006, seg=.6) for i in range(5)]
for x in (-5.4, -3.7, -2): B.box('emit_cool', (x - .06, 3.17, 1.4), (x + .06, 3.199, 6.4), .002, kind='P'); LIGHT.append(dict(k='strip', room='garage', a=[x, 3.14, 1.5], b=[x, 3.14, 6.3], w=34, cool=1))
switch('garage', -.1, 1.15, 1.9, '-x')
# =========================================================== office, spa
room('office'); at(23.1, 0, 1.95, 0); B.box('walnut', (-1.0, .71, -.42), (1.0, .745, .42), .005, grain='x', seg=.25); [B.box('black_metal', (s * .93 - .02, 0, -.36), (s * .93 + .02, .71, -.32), .003) or B.box('black_metal', (s * .93 - .02, 0, .32), (s * .93 + .02, .71, .36), .003) or B.box('black_metal', (s * .93 - .02, 0, -.36), (s * .93 + .02, .04, .36), .003) for s in (-1, 1)]; off(); rcol(23.1, 1.95, 2, .84, 0, .745)
n0 = len(COL); cabinet(23.75, 1.6, '+z', .5, .70, .6, 0, 'walnut', 1, [1, 1, 1.4], 'drawer', handle='brass'); room('office'); put('mid_century_lounge_chair', 23.0, 0, 2.95, math.pi + .3, .95, mv=True, label='Desk chair')
at(22.95, .745, 1.98, math.pi); B.box('steel', (-.17, 0, -.12), (.17, .012, .12), .004); [B.box('black_plastic', (-.15 + .0218 * c, .012, -.10 + .023 * r), (-.133 + .0218 * c, .0145, -.082 + .023 * r), .001, seg=1) for r in range(5) for c in range(14)]; B.box('black_metal', (-.05, .0118, .035), (.05, .0128, .105), .0005); off()
part('laptop', 'hinge', (22.95, .757, 2.10 - .24), [-1, 0, 0], -1.4, 'Laptop', snd='lid', act='laptop', open0=1); at(22.95, .745, 1.98, math.pi); 
R0 = B.xf; off(); a = 1.88; at(22.95, .757, 1.86, 0); ca, sa = math.cos(a - math.pi / 2), math.sin(a - math.pi / 2)
P = np.array([[-.17, 0, 0], [.17, 0, 0], [.17, .22, -.0], [-.17, .22, 0]]); lean = lambda P: np.stack([P[:, 0], P[:, 1] * ca, -P[:, 1] * sa * 1.0 + P[:, 2]], -1)
nrm = np.array([0, sa, ca]); B.emit('screen_pc', lean(P * [.96, .94, 1] + [0, .008, .004]), [nrm] * 4, [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 2, 0, 2, 3], kind='P'); B.emit('black_plastic', lean(P + [0, 0, .003]), [nrm] * 4, P[:, :2], [0, 1, 2, 0, 2, 3]); B.emit('steel', lean(P + [0, 0, -.003]), [-nrm] * 4, P[:, :2], [0, 2, 1, 0, 3, 2]); off(); end()
cable([(23.12, .75, 1.95), (23.4, .75, 1.85), (23.5, .75, 1.6), (23.52, .72, 1.52), (23.5, .3, 1.3), (23.4, .02, .9), (23.0, .006, .5), (22.8, .1, .16), (22.8, .3, .112)]); plate(22.8, .3, .1, '+z'); put('desk_lamp_arm_01', 23.85, .84, 1.85, -2.2, .9, cbox=False); bulb(23.6, 1.3, 1.95, .03, 9); put('stationery_supplies', 22.45, .80, 1.8, .5, .9, cbox=False); put('office_notepads', 22.5, .745, 2.1, math.pi + .1, .9, cbox=False, v=1); item('alarm_clock_01', 22.3, .745, 1.75, -.4 + math.pi, .8, 'Alarm clock')
def shelves(x, z, face, w, h, d, mat, cols, rows, fill=.8, seed=1, y=0, back=True, deco=()):
    """Open shelving loaded with individually sized, tinted books."""
    rng = np.random.RandomState(seed); at(x, y, z, FR[face]); t = .028; [B.box(mat, (-w / 2 + (w - t) * i / cols, 0, 0), (-w / 2 + (w - t) * i / cols + t, h, d), .002, grain='y') for i in range(cols + 1)]; [B.box(mat, (-w / 2, (h - t) * j / rows, 0), (w / 2, (h - t) * j / rows + t, d - .004), .002, grain='x') for j in range(rows + 1)]
    if back: B.box(mat, (-w / 2, 0, 0), (w / 2, h, .012), .001, grain='y')
    pal = np.array([[.42, .10, .07], [.09, .16, .27], [.13, .22, .14], [.56, .47, .32], [.68, .64, .55], [.17, .11, .08], [.06, .06, .07], [.5, .27, .10], [.25, .28, .32], [.36, .07, .12], [.75, .72, .66], [.1, .25, .27]]); cw = (w - t) / cols; rh = (h - t) / rows
    for i in range(cols):
        for j in range(rows):
            if (i, j) in deco: continue
            px = -w / 2 + cw * i + t + .004; pe = px + cw - t - .008; yy = rh * j + t; stop = pe - rng.rand() * cw * (1 - fill) * 2.2; run = 0; lean = 0
            while px < stop - .05:
                if run <= 0: run = rng.randint(1, 7); c = pal[rng.randint(len(pal))] * (.7 + .5 * rng.rand()); hh = rng.uniform(.62, .9) * (rh - t); th = rng.uniform(.018, .046); dd = min(d - .05, rng.uniform(.15, .22))
                run -= 1; k = c * (.93 + .14 * rng.rand()); hb = hh * (1 if rng.rand() < .7 else rng.uniform(.93, 1.04)); th2 = th * rng.uniform(.9, 1.1); zf = d - .02 - rng.rand() * .025
                B.box('books', (px, yy, zf - dd), (px + th2 - .0015, yy + hb, zf), .003, skip='-y-z', C=np.append(k, 0)[:3], seg=1); px += th2
    off(); c = rot_y(np.array([0, 0, d / 2]), FR[face]) + (x, 0, z); rcol(c[0], c[2], w, d, y, y + h, FR[face])
shelves(26.9, 1.85, '-x', 3.1, 2.7, .34, 'walnut', 3, 7, .75, 3, deco=((1, 3), (0, 2), (2, 4))); room('office'); put('ceramic_vase_02', 26.72, 1.21, 1.9, 0, .8, cbox=False); put('mantel_clock_01', 26.72, .83, 2.9, FR['-x'], 1.1, cbox=False); put('horse_statue_01', 26.72, 1.6, .85, -1.2, 1.2, cbox=False)
put('fancy_picture_frame_02', 19.12, 1.6, 2.4, FR['+x'], 1.3, cbox=False); put('drawer_cabinet', 19.42, 0, 1.0, FR['+x'], .72); put('wall_clock', 24.4, 2.4, 3.9, math.pi, 1.4, cbox=False); B.box('rug_grey', (21.7, 0, 1.1), (24.9, .014, 3.4), .005); spots('office', (20.6, 23.1, 25.4), (.9, 3.1), 9); switch('office', 22.0, 1.15, 3.9, '-z')
def tub(x, z, ry, L=1.75, Wd=.8):
    at(x, 0, z, ry); B.lathe('ceramic', [(.0001, .03), (.36, .03), (.42, .12), (.485, .52), (.5, .575), (.498, .585), (.485, .585), (.46, .53), (.40, .2), (.34, .14), (.0001, .13)], (0, 0, 0), 48, sx=L, sz=Wd, power=2.5); B.cyl('chrome', (0, .13, 0), .03, .006, 16); off(); rcol(x, z, L, Wd, 0, .58, ry)
    q = rot_y(np.array([0, 0, -Wd / 2 - .12]), ry) + (x, 0, z); part('tubtap%d' % len(PARTS), 'toggle', (q[0], .8, q[2]), [0, 0, 0], 0, 'Bath filler', act='water', box=[.25, .8, .25], out=(rot_y(np.array([0, .83, -.13]), ry) + (x, 0, z)).tolist(), sink=.15); at(x, 0, z, ry); zz = -Wd / 2 - .12; B.cyl('brass', (0, 0, zz), .05, .012, 20); B.tube('brass', [(0, 0, zz), (0, .84, zz), (0, .875, zz + .02), (0, .89, zz + .05), (0, .89, zz + .36), (0, .86, zz + .385), (0, .84, zz + .385)], .014, 10, caps=True); B.tube('brass', [(-.07, .7, zz), (.07, .7, zz)], .011, 8, caps=True); off(); end()
def shower(x0, z0, x1, z1, y, face, glassside):
    at(0, y, 0); B.box('marble_white', (x0, 0, z0), (x1, .012, z1), .002); off(); (gx0, gz0, gx1, gz1) = glassside; d = np.array([gx1 - gx0, 0, gz1 - gz0]); B.quad('glass', (gx0, y + .01, gz0), d, (0, 2.1, 0), kind='P', seg=99); L = np.linalg.norm(d); rcol((gx0 + gx1) / 2, (gz0 + gz1) / 2, max(.03, abs(d[0])), max(.03, abs(d[2])), y, y + 2.1); cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    n = rot_y(np.array([0, 0, 1.]), FR[face]); w = np.array([cx, y, cz]) - n * (abs(np.dot(n, [x1 - x0, 0, z1 - z0])) / 2); part('shower%d' % len(PARTS), 'toggle', (w + [0, 1.1, 0]).tolist(), [0, 0, 0], 0, 'Shower', act='shower', box=[.3, .5, .3], out=(w + n * .42 + [0, 2.14, 0]).tolist(), sink=y + .015); B.tube('brass', [w + [0, 1.0, 0], w + n * .05 + [0, 1.0, 0], w + n * .05 + [0, 2.2, 0], w + n * .08 + [0, 2.23, 0], w + n * .42 + [0, 2.23, 0], w + n * .42 + [0, 2.17, 0]], .010, 8); B.cyl('brass', w + n * .42 + [0, 2.15, 0], .13, .015, 32); B.box('brass', w + n * .05 - [.03, -1.02, .03], w + n * .05 + [.03, 1.1, .03], .004); end()
room('spa'); tub(29.6, 1.5, 0); cabinet(27.1, 2.2, '+x', 1.9, .78, .5, 0, 'walnut', 2, [1], 'drawer', 'marble_white', plinth=0, handle='brass'); [basin(27.36, .81, z, '+x', .19) for z in (1.75, 2.65)]; room('spa'); B.box('mirror', (27.1, 1.1, 1.35), (27.115, 2.2, 3.05), .004); shower(32.9, .1, 34.9, 1.5, 0, '-x', (32.9, 1.5, 34.2, 1.5)); room('spa'); towelrail(31.0, 1.35, .1, '+z'); towelrail(31.75, 1.35, .1, '+z', 'linen_grey'); put('wooden_stool_01', 30.75, 0, 1.7, .3, 1, mv=True, label='Stool'); put('potted_plant_02', 28.1, 0, .65, .4, 1.1); toilet(28.9, 3.9, '-z'); spots('spa', (28.3, 30.2, 32), (1.2, 2.9), 8); switch('spa', 32.6, 1.15, 3.9, '-z')
# =========================================================== library, theatre, pool
room('library'); shelves(20.1, 11.9, '+x', 5.8, 2.9, .36, 'walnut_dark', 6, 8, .82, 5, deco=((2, 3), (4, 5))); shelves(26.9, 9.5, '-x', 6.6, 2.9, .36, 'walnut_dark', 7, 8, .85, 9, deco=((3, 3), (3, 4), (5, 2))); room('library'); put('marble_bust_01', 26.72, 1.11, 9.45, -1.5, .62, cbox=False); put('brass_vase_04', 26.72, .76, 11.3, 0, 1.2, cbox=False); B.box('rug_grey', (21.7, 0, 8.6), (25.3, .016, 13.2), .006); put('ArmChair_01', 22.5, .016, 11.6, 1.0, 1.05, mv=True, label='Armchair'); put('ArmChair_01', 24.6, .016, 11.7, -1.0, 1.05, mv=True, label='Armchair'); put('Ottoman_01', 23.55, .016, 10.2, 0, .8, mv=True, label='Ottoman'); put('side_table_01', 23.55, .016, 12.1, 0, .9); put('book_encyclopedia_set_01', 23.4, .51, 12.1, .3, .5, cbox=False) if 0 else None; put('vintage_oil_lamp', 23.5, .511, 12.15, 0, .7); bulb(23.5, .85, 12.15, .03, 6); floorlamp(21.4, 13.6, 2.3, 18); put('Chandelier_03', 23.5, 3.38, 9.8, 0, 1.1, cbox=False); [bulb(23.5 + .33 * math.cos(a), 2.75, 9.8 + .33 * math.sin(a), .02, 6) for a in np.arange(8) * .785]; spots('library', (21.6, 25.4), (7.4, 13.6), 9); switch('library', 24.3, 1.15, 6.1, '+z'); item('binoculars', 23.4, .511, 11.95, 1.9, 1, 'Binoculars')
room('theater')
for r, z in enumerate((9.3, 11.5)):
    if r == 0: pass
    for i, x in enumerate((29.1, 30.35, 31.6, 32.85)): at(x, 0, z - 1.0, 0); B.cushion('leather_black', (0, .22, .5), (.98, .36, .95), .05, .006, .003, 11); [B.cushion('leather_black', (s * .5, .36, .5), (.2, .56, 1.0), .06, .012, .003, 11) for s in (-1, 1)]; B.cushion('leather_black', (0, .46, .56), (.76, .2, .8), .07, .035, .006, 12, seed=i); B.cushion('leather_black', (0, .78, .14), (.8, .78, .26), .10, .045, .008, 13, seed=i + 5, tilt=-.2); B.cyl('chrome', (.5, .642, .72), .042, .004, 20); off(); rcol(x, z - .5, 1.2, 1.0, 0, .95)
part('screenbtn', 'toggle', (30, 1.6, 14.85), [0, 0, 0], 0, 'Cinema screen', act='cinema', box=[.05, .05, .05]); end(); EXTRA['screen'] = dict(p=[31, .32, 14.86], w=5.6, h=2.6)
B.box('velvet_dark', (27.6, 0, 14.75), (34.4, .3, 14.9), .01); [B.box('black_metal', (31 + s * 2.8, .3, 14.8), (31 + s * 2.88, 3.0, 14.9), .004) for s in (-1, 1)]; B.box('black_metal', (28.12, 2.92, 14.8), (33.88, 3.0, 14.9), .004)
for sx, wx in ((27.1, 1), (34.9, -1)):
    for k in range(7): z = 7.6 + k * .98; B.box('velvet_dark', (sx, .5, z), (sx + wx * .06, 2.7, z + .9), .02); 
    for z in (8.5, 11.4): B.box('emit_cove', (sx + wx * .061, 1.75, z), (sx + wx * .075, 2.05, z + .06), .002, kind='P'); LIGHT.append(dict(k='point', room='theater', p=[sx + wx * .16, 1.9, z + .03], r=.04, w=5))
rng = np.random.RandomState(4); B.kind = 'P'; [B.lathe('emit_cool', [(.0001, 0), (s, 0)], (28.2 + rng.rand() * 5.6, 3.398, 7.2 + rng.rand() * 6.6), 5, flip=True) for s in rng.uniform(.0015, .005, 240)]; B.kind = 'V'; put('potted_plant_02', 27.75, 0, 14.2, 1, 1.0); switch('theater', 29.3, 1.15, 6.1, '+z'); item('gamepad', 30.9, .57, 8.9, .5, .4, 'Controller') if 0 else None
room('pool'); X0, Z0, X1, Z1 = POOL; yb = -1.45; ch = A.alloc(X1 - X0, Z1 - Z0, .6); P = np.array([[X0, yb, Z1], [X1, yb, Z1], [X1, yb, Z0], [X0, yb, Z0]], float); B.emit('mosaic', P, [[0, 1, 0]] * 4, P[:, [0, 2]], [0, 1, 2, 0, 2, 3], chart=ch, L=P[:, [0, 2]] - [X0, Z0], kind='L'); ch = A.alloc(2 * (X1 - X0 + Z1 - Z0) + 2, 1.5, .6); lx = 0
for o, eu in (([X0, yb, Z0], [X1 - X0, 0, 0]), ([X1, yb, Z0], [0, 0, Z1 - Z0]), ([X1, yb, Z1], [X0 - X1, 0, 0]), ([X0, yb, Z1], [0, 0, Z0 - Z1])): B.quad('mosaic', o, eu, [0, -yb, 0], chart=ch, lo=(lx, 0), kind='L'); lx += np.linalg.norm(eu) + .4
for i in range(4): B.box('mosaic', (X0, yb, Z0), (X0 + .35 * (4 - i), yb + .32 * (i + 1), Z0 + 2.4), .004, seg=.3); FLO.append([X0, Z0, X0 + .35 * (4 - i), Z0 + 2.4, yb + .32 * (i + 1)])
[B.box('marble_white', *q, .008, seg=.5) for q in (((X0 - .35, 0, Z0 - .35), (X1 + .35, .02, Z0)), ((X0 - .35, 0, Z1), (X1 + .35, .02, Z1 + .35)), ((X0 - .35, 0, Z0), (X0, .02, Z1)), ((X1, 0, Z0), (X1 + .35, .02, Z1)))]; FLO.append([X0, Z0, X1, Z1, yb]); EXTRA['poolwater'] = [X0, Z0, X1, Z1, -.13]
B.quad('water', (X0, -.13, Z1), (X1 - X0, 0, 0), (0, 0, Z0 - Z1), kind='P', seg=99); [B.box('emit_pool', (X0 + 1.5 + i * 2.2, -.75, Z0 + .001), (X0 + 1.7 + i * 2.2, -.6, Z0 + .012), .002, kind='P') for i in range(3)]; [LIGHT.append(dict(k='pool', room='pool', p=[X0 + 1.6 + i * 2.2, -.68, Z0 + .1], w=30)) for i in range(3)]
def lounger(x, z, ry, mat='linen_white', y=0, frame='walnut'):
    at(x, y, z, ry); [B.box(frame, (s * .33 - .02, .22, -.95), (s * .33 + .02, .27, .95), .004, grain='z') or B.box(frame, (s * .33 - .02, 0, -.8), (s * .33 + .02, .22, -.74), .003) or B.box(frame, (s * .33 - .02, 0, .74), (s * .33 + .02, .22, .8), .003) for s in (-1, 1)]; B.cushion(mat, (0, .315, .28), (.66, .09, 1.3), .035, .012, .004, 14); B.cushion(mat, (0, .53, -.66), (.66, .72, .09), .035, .012, .004, 14, tilt=-.95); B.cushion('terry', (0, .72, -.78), (.5, .1, .16), .05, .01, .003, 9); off(); rcol(x, z, .75, 1.95, y, y + .36, ry)
[lounger(46.2 + 0 * i, 4.4 + 2.6 * i, -math.pi / 2, 'linen_white') for i in range(3)]; put('side_table_01', 46.3, 0, 5.7, 0, .8); [put('potted_plant_02', *p, 1.7) for p in ((36.0, 0, 1.1, .3), (46.2, 0, 1.0, 2), (46.2, 0, 13.9, 4))]; put('potted_plant_01', 35.9, 0, 13.0, 0, 1.5) if 0 else None; item('rubber_duck_toy', 41, -.13, 8, .6, .9, 'Rubber duck', fl=1); put('lifebuoy', 35.2, 1.5, 9.5, FR['+x'], .8, cbox=False); towelrail(35.1, 1.3, 11.2, '+x', 'linen_blue'); spots('pool', (36.4, 46), (2, 7.5, 13.2), 22); switch('pool', 35.1, 1.15, 5.95, '+x')
# =========================================================== upper floor
spots('gallery', (9.5, 12.5, 15.5, 18.5), (4.3,), 9); room('gallery'); put('hanging_picture_frame_02', 14, UP + 1.6, 2.7, 0, 1.7, cbox=False); put('small_wooden_table_01', 14, UP, 2.95, 0, .95); put('ceramic_vase_04', 13.75, UP + .5, 2.95, 0, .9); put('brass_vase_02', 14.3, UP + .5, 2.95, 0, .6); B.box('rug_grey', (9, UP, 4.0), (18.2, UP + .012, 5.3), .004, seg=.5); switch('gallery', 8.1, UP + 1.15, 2.95, '+x')
spots('uhallw', (6.5,), (1.6, 4.4), 8); room('uhallw'); put('ClassicNightstand_01', 7.55, UP, .6, FR['-x'], 1.0) if 0 else put('potted_plant_01', 7.4, UP, .7, 1, 1.05); switch('uhallw', 5.1, UP + 1.15, 1.85, '+x'); [spots('uhalle', (x,), (4.8,), 7) for x in (22, 25, 28, 31, 34)]; room('uhalle'); put('fancy_picture_frame_02', 24.6, UP + 1.62, 5.9, math.pi, 1.2, cbox=False); put('painted_wooden_bench', 24.4, UP, 3.95, 0); switch('uhalle', 20.1, UP + 1.15, 5.88, '+x') if 0 else switch('uhalle', 20.5, UP + 1.15, 5.9, '-z')
def nightstand(x, z, face, y): cabinet(x, z, face, .55, .46, .42, y, 'walnut', 1, [1, 1], 'drawer', None, 0, handle='brass')
def lamp(x, y, z, mat='ceramic', w=11):
    B.lathe(mat, [(.0001, 0), (.05, 0), (.055, .01), (.085, .08), (.09, .13), (.07, .2), (.02, .245), (.014, .27), (.0001, .27)], (x, y, z), 26); B.lathe('linen_white', [(.105, .27), (.14, .27), (.105, .46)], (x, y, z), 28) if 0 else B.lathe('linen_white', [(.145, .26), (.11, .47)], (x, y, z), 28); B.lathe('linen_white', [(.143, .26), (.108, .47)], (x, y, z), 28, flip=True, kind='P'); B.lathe('emit_warm', [(.0001, .3), (.025, .32), (.028, .36), (.0001, .4)], (x, y, z), 12, kind='P', flip=True); bulb(x, y + .36, z, .03, w)
def bed(x, z, ry, y, duvet='linen_white', thr='linen_grey', head='linen_grey', pil=('linen_white', 'linen_white')):
    """Head end at local -z."""
    at(x, y, z, ry); [B.cushion(head, (-1.0 + .29 + i * .29 * 2 - .0, .72, -1.17), (.57, 1.0, .14), .05, .022, .004, 11, seed=i) for i in range(4)] if 0 else [B.cushion(head, (-1.2 + .2 + i * .4, .66, -1.18), (.398, 1.12, .15), .05, .018, .003, 11, seed=i) for i in range(6)]
    B.cushion(head, (0, .2, 0), (2.1, .26, 2.2), .04, .004, .003, 18); [B.box('black_metal', (sx * .95 - .03, 0, sz * .98 - .03), (sx * .95 + .03, .09, sz * .98 + .03), .003) for sx in (-1, 1) for sz in (-1, 1)]; B.cushion('linen_white', (0, .44, 0), (1.98, .27, 2.12), .06, .006, .003, 18)
    for sx in (-1, 1): B.cushion(pil[0], (sx * .5, .70, -.86), (.86, .17, .52), .08, .06, .016, 17, seed=4 + sx, tilt=-.55); B.cushion(pil[1], (sx * .48, .69, -.60), (.74, .15, .46), .07, .055, .016, 17, seed=8 + sx, tilt=-.42)
    off(); cloth('duvet', x, y, z, ry, duvet); cloth('throw', x, y, z, ry, thr); rcol(x, z, 2.2, 2.35, y, y + .62, ry)
def curtain(x, z0, z1, y0, y1, ax='z', mat='linen_white', amp=.045, seed=0):
    n = int(abs(z1 - z0) * 34) + 8; rng = np.random.RandomState(seed); u = np.linspace(0, 1, n); a = np.cumsum(rng.uniform(.75, 1.25, n)) * .92; r = []
    for k in (0, .02, .35, .7, 1): m = amp * (.75 + .25 * k); q = np.sin(a) * m + .012 * np.sin(a * .37 + 2 * k); al = z0 + (z1 - z0) * u; r.append(np.stack([al, np.full(n, y1 + (y0 - y1) * k), x + q], -1) if ax == 'x' else np.stack([x + q, np.full(n, y1 + (y0 - y1) * k), al], -1))
    r = np.array(r); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(u) * (z1 - z0), np.diff(np.sin(a) * amp)))]); uv = np.stack(np.meshgrid(np.linspace(0, y1 - y0, 5), L, indexing='ij')[::-1], -1); B.surf(mat, r, 5, n, uvs=uv); B.surf(mat, r, 5, n, uvs=uv, flip=True)
room('bedA'); bed(6.65, 10.6, -math.pi / 2, UP); [nightstand(7.9, z, '-x', UP) for z in (9.15, 12.05)]; room('bedA'); lamp(7.68, UP + .46, 9.1); lamp(7.68, UP + .46, 12.1); B.box('rug', (3.4, UP, 8.7), (6.9, UP + .02, 12.6), .008, seg=.35); cable([(7.6, UP + .47, 9.22), (7.5, UP + .47, 9.3), (7.62, UP + .46, 9.44), (7.8, UP + .2, 9.47), (7.88, UP + .3, 9.55), (7.892, UP + .3, 9.6)]); plate(7.9, UP + .3, 9.6, '-x')
at(7.58, UP + .461, 9.2, .4); B.box('black_glass', (-.036, 0, -.074), (.036, .008, .074), .003); off(); put('modern_arm_chair_01', 1.6, UP, 13.2, 2.2, 1, mv=True, label='Armchair'); put('side_table_tall_01', .8, UP, 13.6, 0, .8); put('potted_plant_01', .65, UP, 14.35, 2, 1.0); put('hanging_picture_frame_02', 4.0, UP + 1.65, 6.1, 0, 1.6, cbox=False); put('modern_wooden_cabinet', 4.0, UP, 6.4, 0, .9); put('standing_picture_frame_01', 3.3, UP + .61, 6.4, -math.pi / 2, 1.1, cbox=False); put('ceramic_vase_01', 4.7, UP + .61, 6.4, 0, .8); curtain(14.78, .25, .95, UP + .02, UP + 2.8, 'x', seed=1); curtain(14.78, 7.0, 7.8, UP + .02, UP + 2.8, 'x', seed=2); spots('bedA', (1.6, 6.2), (7.6, 13.6), 8); switch('bedA', 6.3, UP + 1.15, 6.1, '+z'); item('book_encyclopedia_set_01', 0, 0, 0) if 0 else None
room('mbath'); at(0, UP, 0); off(); B.xf = None
def lift(fn, *a):  # reuse ground-level fixtures upstairs
    n = {k: len(g['P']) for k, g in B.g.items()}; c0, p0 = len(COL), set(PARTS); fn(*a)
    for k, g in B.g.items():
        for i in range(n.get(k, 0), len(g['P'])): g['P'][i] = g['P'][i] + [0, UP, 0]
    for c in COL[c0:]: c[1] = round(c[1] + UP, 3)
    for p in set(PARTS) - p0: PARTS[p]['pivot'][1] += UP; [PARTS[p].__setitem__(k, [PARTS[p][k][0], PARTS[p][k][1] + UP, PARTS[p][k][2]]) for k in ('out',) if k in PARTS[p]]; [PARTS[p].__setitem__('sink', PARTS[p]['sink'] + UP) for _ in (0,) if 'sink' in PARTS[p]]
lift(tub, 1.0, 3.0, math.pi / 2); lift(toilet, 4.35, 5.9, '-z'); cabinet(4.9, 3.35, '-x', 2.0, .78, .5, UP, 'walnut', 2, [1], 'drawer', 'marble_white', 0, handle='brass'); [basin(4.64, UP + .81, z, '-x', .19) for z in (2.9, 3.8)]; room('mbath'); B.box('mirror', (4.885, UP + 1.1, 2.4), (4.9, UP + 2.25, 4.3), .004); EXTRA['mirror'] = [4.88, UP + 1.1, 2.4, UP + 2.25, 4.3]; shower(.1, .1, 2.0, 1.5, UP, '+x', (.75, 1.5, 2.0, 1.5)); room('mbath'); towelrail(2.6, UP + 1.35, .1, '+z'); towelrail(3.3, UP + 1.35, .1, '+z'); B.box('rug_grey', (1.75, UP, 2.3), (2.5, UP + .014, 3.7), .005); put('wooden_stool_01', .75, UP, 4.6, 0, 1, mv=True, label='Stool'); spots('mbath', (1.3, 3.4), (1.2, 4.6), 8); switch('mbath', 2.05, UP + 1.15, 5.9, '-z')
room('bathB'); lift(tub, 23.6, .75, 0); lift(toilet, 26.4, .1, '+z'); cabinet(24.5, 3.5, '-z', 1.6, .78, .5, UP, 'oak', 2, [1], 'drawer', 'marble_white', 0, handle='steel'); basin(24.5, UP + .81, 3.24, '-z', .2, 'steel'); room('bathB'); B.box('mirror', (23.8, UP + 1.1, 3.488), (25.2, UP + 2.1, 3.5), .004); towelrail(20.1, UP + 1.35, 1.6, '+x', 'linen_blue'); put('potted_plant_04', 25.1, UP + .81, 3.3, 0, 1); item('rubber_duck_toy', 24.1, UP + .585, .6, 1, .35, 'Rubber duck') if 0 else None; spots('bathB', (21.8, 25), (1.8,), 8); switch('bathB', 20.75, UP + 1.15, 3.5, '-z')
room('bedB'); bed(23.0, 13.0 - 1.9, 0, UP, 'linen_blue', 'linen_white', 'linen', ('linen_white', 'linen_blue')) if 0 else bed(21.35, 10.9, math.pi / 2, UP, 'linen_white', 'linen_blue', 'linen', ('linen_white', 'linen_blue')); [nightstand(20.1, z, '+x', UP) for z in (9.4, 12.4)]; room('bedB'); lamp(20.32, UP + .46, 9.4, 'marble_black'); lamp(20.32, UP + .46, 12.4, 'marble_black'); put('drawer_cabinet', 25.6, UP - .22, 8.2, -math.pi / 2, .95) if 0 else put('modern_wooden_cabinet', 25.65, UP, 8.4, -math.pi / 2, .8); put('fancy_picture_frame_02', 25.89, UP + 1.55, 8.4, -math.pi / 2, 1.3, cbox=False); put('Rockingchair_01', 24.6, UP - .1, 13.7, -2.4, 1, mv=True, label='Rocking chair'); curtain(14.78, 20.3, 20.7, UP + .02, UP + 2.8, 'x', 'linen_blue', seed=3); curtain(14.78, 25.2, 25.85, UP + .02, UP + 2.8, 'x', 'linen_blue', seed=4); spots('bedB', (21.6, 24.6), (7.4, 13.6), 8); switch('bedB', 22.0, UP + 1.15, 6.1, '+z'); item('alarm_clock_01', 20.42, UP + .46, 9.62, 1.4, .8, 'Alarm clock'); item('football', 24.9, UP + .11, 12.4, 0, 1, 'Football', v=1)
def wardrobe(x, z, face, w, y, seed):
    rng = np.random.RandomState(seed); at(x, y, z, FR[face]); [B.box('oak', (s, 0, 0), (s + .02, 2.35, .56), .001, grain='y') for s in np.linspace(-w / 2, w / 2 - .02, 3)]; [B.box('oak', (-w / 2, yy, 0), (w / 2, yy + .02, .56), .001, grain='x') for yy in (.08, 2.33, 1.98)]; B.box('oak', (-w / 2, 0, 0), (w / 2, 2.35, .01), .001, grain='y'); B.tube('brass', [(-w / 2 + .02, 1.88, .3), (w / 2 - .02, 1.88, .3)], .012, 8); pal = [(.05, .06, .09), (.7, .68, .62), (.24, .27, .31), (.36, .12, .1), (.12, .16, .12), (.5, .4, .28), (.75, .75, .73), (.1, .1, .11), (.28, .36, .45)]; px = -w / 2 + .1
    while px < w / 2 - .12:
        if abs(px) < .05: px += .08; continue
        c = np.array(pal[rng.randint(len(pal))]) * rng.uniform(.8, 1.15); ln = rng.choice([.72, .78, 1.15, 1.35], p=[.4, .3, .2, .1]); th = rng.uniform(.028, .05); n, m = 9, 15; P = []; ph = rng.rand(3) * 6
        for sd in (1, -1):
            for i in range(n):
                v = i / (n - 1); wd = (.075 + .15 * min(1, v * 5)) * (1 + .06 * math.sin(v * 4 + ph[0])); yy = 1.80 - .012 - ln * v - (0)
                P.append([(px + sd * th / 2 * (.5 + .7 * v) * math.cos((j / (m - 1) - .5) * math.pi) ** .4 + .011 * math.sin(j * 1.6 + ph[1] + v * 2) * v, yy - .05 * abs(j / (m - 1) - .5) * 2 * (1 - min(1, v * 4)), .3 + (j / (m - 1) - .5) * 2 * wd) for j in range(m)])
        P = np.array(P); B.surf('cloth_vc', P[:n], n, m, C=c, flip=True); B.surf('cloth_vc', P[n:], n, m, C=c); B.tube('chrome', [(px, 1.795, .3), (px, 1.86, .3), (px + .002, 1.895, .31), (px, 1.897, .29)], .0018, 5); px += th + rng.uniform(.012, .035)
    for i in range(int(w / .32)): bx = -w / 2 + .16 + i * .32; hh = rng.uniform(.11, .15); B.box('lacquer' if rng.rand() < .5 else 'linen_grey', (bx - .12, 2.0, .15), (bx + .12, 2.0 + hh, .48), .002) if rng.rand() < .85 else 0
    for i in range(int(w / .28)):   # shoes
        bx = -w / 2 + .15 + i * .28; mt = ('leather', 'leather_black', 'linen_white')[rng.randint(3)]
        for s in (-1, 1): B.cushion(mt, (bx + s * .052, .145, .33), (.085, .085, .27), .04, .008, .003, 8, seed=i)
    off(); c = rot_y(np.array([0, 0, .28]), FR[face]) + (x, 0, z); rcol(c[0], c[2], w, .56, y, y + 2.35, FR[face])
room('closB'); wardrobe(28.5, 12.5, '-x', 4.4, UP, 1); [spots('closB', (27.1,), (z,), 8) for z in (11, 13, 14.4)]; switch('closB', 26.1, UP + 1.15, 13.15, '+x'); room('closB'); put('Ottoman_01', 26.75, UP, 10.7, .1, .7, mv=True, label='Ottoman'); put('ornate_mirror_01', 27.3, UP + 1.25, 10.1, 0, 1.6, cbox=False)
room('closC'); wardrobe(26.1, 8, '+x', 3.6, UP, 7); [spots('closC', (27.5,), (z,), 8) for z in (7, 9)]; switch('closC', 28.5, UP + 1.15, 7.3, '-x')
room('bedC'); bed(29.9, 11.2, math.pi / 2, UP, 'linen_grey', 'linen_rust', 'leather', ('linen_white', 'linen_grey')); [nightstand(28.7, z, '+x', UP) for z in (9.72, 12.72)]; room('bedC'); lamp(28.9, UP + .46, 9.72, 'brass'); lamp(28.9, UP + .46, 12.72, 'brass'); B.box('rug_grey', (30.2, UP, 9.4), (33.6, UP + .016, 13.0), .006, seg=.4)
at(34.9, UP + 1.35, 12.2, -math.pi / 2); B.box('black_plastic', (-.85, -.48, 0), (.85, .48, .035), .004); off(); part('tv', 'toggle', (34.85, UP + 1.35, 12.2), [0, 0, 0], 0, 'Television', act='tv', box=[.1, .9, 1.6]); at(34.9, UP + 1.35, 12.2, -math.pi / 2); B.quad('screen_tv', (-.84, -.47, .0355), (1.68, 0, 0), (0, .94, 0), uvo=None, kind='P', seg=99); off(); end(); put('modern_wooden_cabinet', 34.65, UP, 12.2, -math.pi / 2, .85); item('gamepad', 34.6, UP + .585, 11.9, -.9, .4, 'Controller'); put('boombox', 34.62, UP + .58, 12.8, -math.pi / 2, .7, radio=1, label='Radio'); put('modern_arm_chair_01', 32.6, UP, 7.3, -.6, 1, mv=True, label='Armchair'); curtain(14.78, 28.8, 29.3, UP + .02, UP + 2.8, 'x', 'linen_grey', seed=5); curtain(14.78, 34.3, 34.85, UP + .02, UP + 2.8, 'x', 'linen_grey', seed=6); spots('bedC', (30.2, 33.4), (7.4, 13.6), 8); switch('bedC', 31.0, UP + 1.15, 6.1, '+z')
# =========================================================== outside
room('ext'); [lounger(x, 19.2, .0 + .03 * i, 'linen_white', -.02, 'oak') for i, x in enumerate((37.5, 39.3, 41.1))]; put('outdoor_table_chair_set_01', 4.4, -.02, 18.9, .4, 1.15); put('stone_fire_pit', 14.2, .16, 19.2, 0, 1.1)
sofa(14.2, 17.0, 0, (.95, .95), 'linen_grey'); sofa(17.1, 19.3, -math.pi / 2, (.95, .95), 'linen_grey'); [put('planter_box_02', x, -.02, 20.7, 0, 1.2) for x in (8.5, 20.5, 26, 31)]; put('planter_box_01', 10.5, -.02, -.6, 0, 1.3); put('planter_box_01', 19.0, -.02, -.6, 0, 1.3); sofa(30.5, 16.0, 0, (.9, .9), 'linen') if 0 else None; item('watering_can_metal_01', 9.6, -.02, 20.5, .4, 1.2, 'Watering can'); item('american_football', 22, .02, 25, .4, .65, 'Football')
EXTRA['balcony'] = []; at(3.2, UP, 16.4, 0); off(); [put('modern_arm_chair_01', x, UP, z, r, 1, mv=True, label='Armchair') for x, z, r in ((3.0, 16.3, .2), (24.5, 16.3, -.2))]
