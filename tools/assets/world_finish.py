# Continuation of build_world.py (exec'd in its namespace): road, terrain, forest layout, data export, bake materials, props as occluders.
import numpy as np
from mathutils import noise as mn
def nz(x, y, f, seed=0, o=4): return mn.fractal(Vector((x * f + seed * 17.3, y * f - seed * 9.1, seed * 3.7)), 1.0, 2.0, o)
def sstep(a, b, v): t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t)
RY = -32.0
def pathx(y): return -2 + 7 * math.sin((y - 24) * .021) + 3.2 * math.sin((y - 24) * .053) * sstep(30, 60, y)
def drive(x): return max(sstep(-22.5, -20.5, x) * (1 - sstep(-9.5, -7.5, x)), sstep(7.5, 9.5, x) * (1 - sstep(20.5, 22.5, x)))
def H(x, y):
    base = LZ - .02; h = base; n = nz(x, y, .035, 1) * 1.6 + nz(x, y, .16, 2) * .22
    back = max(0, y - 20); side = max(0, abs(x) - 27); far = max(0, -39 - y)
    rise = sstep(0, 22, back) * (back * .028) + sstep(0, 25, side) * side * .035 + sstep(0, 20, far) * far * .02
    w = max(sstep(20, 34, y), sstep(25, 38, abs(x)) * sstep(-24, -18, y), sstep(-37.5, -46, y) if y < -37.5 else 0); h += rise * 1.0 + n * w
    if y < -46 and 24 < x < 70 and y > -75: k = sstep(24, 29, x) * (1 - sstep(65, 70, x)) * sstep(-75, -71, y) * (1 - sstep(-50, -46, y)); h = h * (1 - k) + (-.3) * k
    if y > 20:  # Blackwood Road: worn into the hillside
        d = abs(x - pathx(y)); k = 1 - sstep(2.2, 5.0, d); hb = LZ + .02 + rise * .85 + nz(0, y, .05, 5) * .3; h = h * (1 - k) + hb * k; h += .16 * math.exp(-((d - 3.2) / .8) ** 2)
        d2 = math.hypot(x - pathx(214), y - 214); k = 1 - sstep(16, 24, d2); h = h * (1 - k) + (LZ + rise * .85) * k
    if -28.6 < y < -24.3: h -= .75 * math.sin(math.pi * (y + 28.6) / 4.3) ** 2 * (1 - drive(x))
    if -40 < y < -35.6: h -= .55 * math.sin(math.pi * (y + 40) / 4.4) ** 2
    if y < -24.3 and y > -28.6 or -35.6 > y > -40 or y <= -28.6 and y >= -35.6: pass
    if -35.7 <= y <= -28.3: h = LZ - .06
    h += nz(x, y, .5, 3, 2) * .03 * (1 if (abs(x) > 24.5 or y > .5 or y < -24.6) else 0)
    return h
def lines(a, b, mid0, mid1, fine, coarse, must):
    v = set(must); x = mid0
    while x < mid1: v.add(round(x, 3)); x += fine
    x = mid0; s = fine
    while x > a: x -= s; s = min(coarse, s * 1.16); v.add(round(max(a, x), 3))
    x = mid1; s = fine
    while x < b: x += s; s = min(coarse, s * 1.16); v.add(round(min(b, x), 3))
    v = sorted(v); out = [v[0]]
    for q in v[1:]:
        if q - out[-1] < fine * .35:
            if q in must and out[-1] not in must: out[-1] = q
            elif q in must: out.append(q)
        else: out.append(q)
    return out
X0, X1, Y0, Y1 = -140, 140, -125, 250
xs = lines(X0, X1, -30, 30, 1.6, 6, {-24.0, 24.0, -21.0, -9.0, 9.0, 21.0, -11.2, -7.7, 7.7}); ys = lines(Y0, Y1, -40, 34, 1.6, 4.5, {-35.7, -28.4, -24.5, 0.0, 15.2, 10.4, 14.8})
def hole(x, y): return (-24 < x < 24 and -24.5 < y < 0) or (-7.7 < x < 7.7 and 0 < y < 15.2) or (-11.2 < x < -7.7 and 10.4 < y < 14.8) or (-35.7 < y < -28.4) or ((-21 < x < -9 or 9 < x < 21) and -28.4 < y < -24.5)
HZ = {(i, j): H(x, y) for i, x in enumerate(xs) for j, y in enumerate(ys)}
def splat(x, y):  # R gravel, G grass, B forest litter; remainder mud
    j = nz(x, y, .12, 7) * .5; yard = (1 - sstep(24.5, 27.5, abs(x) + j * 3)) * (1 - sstep(20.5, 24, y + j * 3)) * (1 if y > -1 else 0); pth = (1 - sstep(1.6, 3.6, abs(x - pathx(y)) + j)) if y > 20 else 0
    fo = max(sstep(24, 31, y + j * 4), sstep(28, 36, abs(x) + j * 4) * sstep(-20, -10, y), sstep(42, 52, -y) * (0 if 24 < x < 70 else 1)); shoulder = 1 if (-28.4 - 1.1 < y < -27.6 or -36.6 < y < -35.6) else 0
    r = max(yard * (.75 + j), shoulder, pth * .55, (sstep(28, 30, x) * (1 - sstep(62, 66, x)) if -62 < y < -47 else 0)); r = max(0, min(1, r)); g = max(0, min(1, (1 - r) * (1 - fo) * (.95 + j))); b = max(0, min(1, (1 - r) * fo * (1 - pth) * (1 + j * .4))); return r, g, b
SPL = {(i, j): splat(x, y) for i, x in enumerate(xs) for j, y in enumerate(ys)}
CHX = [X0, -30, 0, 30, X1]; CHY = [Y0, -40, 0, 40, 110, 180, Y1]
for a in range(len(CHX) - 1):
    for b in range(len(CHY) - 1):
        ii = [i for i, x in enumerate(xs) if CHX[a] <= x <= CHX[a + 1]]; jj = [j for j, y in enumerate(ys) if CHY[b] <= y <= CHY[b + 1]]
        if b < len(CHY) - 1 and jj[-1] + 1 < len(ys): jj.append(jj[-1] + 1)
        if ii[-1] + 1 < len(xs): ii.append(ii[-1] + 1)
        vid, V, C, F = {}, [], [], []
        def vtx(i, j):
            if (i, j) not in vid: vid[i, j] = len(V); V.append((xs[i], ys[j], HZ[i, j])); C.append(SPL[i, j])
            return vid[i, j]
        for i, i2 in zip(ii, ii[1:]):
            for j, j2 in zip(jj, jj[1:]):
                if not hole((xs[i] + xs[i2]) / 2, (ys[j] + ys[j2]) / 2): F.append((vtx(i, j), vtx(i2, j), vtx(i2, j2), vtx(i, j2)))
        if not F: continue
        me = bpy.data.meshes.new(f'terrain_{a}_{b}'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap'); ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for l in me.loops: co = V[l.vertex_index]; uv.data[l.index].uv = (co[0] / 2, co[1] / 2)
        ca.data.foreach_set('color', [c for v in C for c in (*v, 1.0)]); me.shade_smooth(); o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o)
# road strip, lines, guard rail
rx = sorted({X0, X1, *range(-140, 141, 10)})
for a, b in zip(rx, rx[1:]):
    G.poly('far', 'road', [(a, -35.7, LZ - .06), (b, -35.7, LZ - .06), (b, RY, LZ + .01), (a, RY, LZ + .01)]); G.poly('far', 'road', [(a, RY, LZ + .01), (b, RY, LZ + .01), (b, -28.3, LZ - .03), (a, -28.3, LZ - .03)])
    for yy, c in ((RY - .16, (.62, .43, .08)), (RY + .06, (.62, .43, .08)), (-35.3, (.7, .7, .66)), (-28.9, (.7, .7, .66))): G.rect('far', 'linepaint', 'z', LZ + .018 - abs(yy + .05 - RY) * .015, 1, a, b, yy, yy + .1, c)
for x0, x1 in ((-70, -32), (30, 78)):
    G.poly('far', 'metal_rust', [(x1, -27.6, .28), (x0, -27.6, .28), (x0, -27.6, .6), (x1, -27.6, .6)], col=(.7, .7, .7)); G.poly('far', 'metal_rust', [(x0, -27.55, .28), (x1, -27.55, .28), (x1, -27.55, .6), (x0, -27.55, .6)], col=(.5, .5, .5)); [G.box('far', 'wood_old', (x - .07, -27.55, -.9), (x + .07, -27.42, .62)) for x in range(int(x0), int(x1) + 1, 4)]
# railway on its embankment, far across the road
G.poly('far', 'gravel', [(X0, -96, 1.6), (X1, -96, 1.6), (X1, -92, 1.6), (X0, -92, 1.6)]); G.poly('far', 'gravel', [(X0, -92, 1.6), (X1, -92, 1.6), (X1, -87, -1), (X0, -87, -1)]); [G.box('far', 'rust', (X0, y - .04, 1.6), (X1, y + .04, 1.76)) for y in (-94.7, -93.3)]
poles = [(x, -39.2) for x in range(-133, 140, 38)]
for x, y in poles: prop('pole', x, y, H(x, y) - .4, math.pi / 2)
# wooden walk-boards over the ditch by the payphone, stray junk, old cars in the woods
prop('log', -9, 27, H(-9, 27) - .02, .8, 1.4); prop('log', 12, 31, H(12, 31) - .02, 2.2, 1.6); prop('tyre', 14, 26, H(14, 26) - .35, .4); prop('log', pathx(70) - 1.5, 70, H(pathx(70) - 1.5, 70), .3, 1.5); prop('tyre', pathx(60) + 3.5, 60, H(pathx(60) + 3.5, 60) - .3, 1)
FPX, FPY = 21.0, 58.0; prop('payphone', FPX, FPY, H(FPX, FPY), face(-.9, -1), 1.12, 'forestphone'); anchor('forestphone', FPX, FPY, H(FPX, FPY) + 1.1)
# ---------------------------------------------------------------- forest
trees = []; grid = {}
def clear(x, y):
    if abs(x) < 26.5 and -25 < y < 23.2: return False
    if -41 < y < -25: return False
    if y > 20 and abs(x - pathx(y)) < 3.4: return False
    if math.hypot(x - pathx(214), y - 214) < 19: return False
    if 23 < x < 70 and -72 < y < -40: return False
    if math.hypot(x - BX, y - BY) < 9 or (-60 < x < -22 and -50 < y < -40): return False
    if y < -86: return False
    if math.hypot(x - FPX, y - FPY) < 3.0: return False
    if -30 < x < 30 and -45 < y < -41: return False
    return True
tries = 0
while tries < 60000:
    tries += 1; x, y = R.uniform(X0 + 3, X1 - 3), R.uniform(-86, Y1 - 3)
    if not clear(x, y): continue
    if y > 40 and abs(x - pathx(y)) > 62: continue
    edge = min(abs(abs(x) - 27) if y < 24 else 99, abs(y - 24) if abs(x) < 30 else 99, abs(x - pathx(y)) - 3 if y > 24 else 99)
    dmin = 2.1 if edge < 8 else 2.9 + (0 if y < 90 else .3); k = (int(x // 3), int(y // 3))
    if any((x - t[0]) ** 2 + (y - t[1]) ** 2 < dmin * dmin for a in (-1, 0, 1) for b in (-1, 0, 1) for t in grid.get((k[0] + a, k[1] + b), [])): continue
    r = R.random(); typ = 0 if r < .5 else 1 if r < .78 else 2 if r < .92 else 3  # tall pine, spruce, bare hardwood, dead snag
    t = (x, y, H(x, y) - .1, R.uniform(.75, 1.25), R.uniform(0, 6.283), typ); grid.setdefault(k, []).append(t); trees.append(t)
scrub = []
for _ in range(16000):
    x, y = R.uniform(-62, 62), R.uniform(-46, 120); s = SP = splat(x, y)
    if hole(x, y) or (y > 30 and abs(x - pathx(y)) < 1.7) or (abs(x) < 25 and -1 < y < 22 and R.random() < .93) or -36.4 < y < -27.7: continue
    p = s[1] * .8 + s[2] * .42 + (.1 if abs(x) < 26 and 0 < y < 24 else 0)
    if R.random() > p: continue
    scrub.append((x, y, H(x, y) - .02, R.uniform(.7, 1.4), R.uniform(0, 6.283), 0 if s[1] > s[2] and R.random() < .85 else 1 if R.random() < .55 else 2))
print('trees', len(trees), 'scrub', len(scrub))
# ---------------------------------------------------------------- data for the game (three.js axes: x, y up, z = -blender y)
hx, hy = np.arange(X0, X1 + 1), np.arange(Y0, Y1 + 1); hm = np.array([[H(float(x), float(y)) for x in hx] for y in hy], np.float32)
b = lambda a, k: struct.pack(f'<{len(a) * k}f', *[c for t in a for c in t])
rm = np.zeros((112, 160), np.uint8)  # 0.125 m cells... x -12..8, y -.2..15.6
RMX, RMY, RMS = -12.0, -.4, .15; rm = np.zeros((int(16.6 / RMS), int(20.4 / RMS)), np.uint8)
for n, x0, y0, x1, y1 in rooms:
    for j in range(rm.shape[0]):
        for i in range(rm.shape[1]):
            cx, cy = RMX + (i + .5) * RMS, RMY + (j + .5) * RMS
            if x0 <= cx < x1 and y0 <= cy < y1: rm[j, i] = n
T3 = [(x, z, -y, s, r, t) for x, y, z, s, r, t in trees]; S3 = [(x, z, -y, s, r, t) for x, y, z, s, r, t in scrub]; hb = (np.clip(hm * 200, -32000, 32000)).astype('<i2').tobytes()
blob = b(T3, 6) + b(S3, 6) + hb + (b'\0' * (len(hb) % 4)) + rm.tobytes(); os.makedirs(f'{REPO}/assets/world', exist_ok=True); open(f'{REPO}/assets/world/world.bin', 'wb').write(blob)
r3 = lambda v: round(v, 3)
data = dict(trees=len(T3), scrub=len(S3), height=dict(x0=X0, z0=-Y1, nx=len(hx), ny=len(hy), y0=Y0, q=200), roommap=dict(x0=RMX, y0=RMY, s=RMS, nx=rm.shape[1], ny=rm.shape[0]), lotY=LZ,
    props=[[p['n'], r3(p['x']), r3(p['z']), r3(-p['y']), r3(p['r']), r3(p['s'])] + ([p['id']] if p['id'] else []) for p in props],
    cols=[[c[0], c[2], r3(-c[4]), c[3], c[5], r3(-c[1])] + c[6:] for c in cols], doors=[{**{k: v for k, v in d.items() if v is not None and k not in ('dy', 'box', 'ax')}, **({'dz': -d['dy']} if 'dy' in d else {}), **({'box': [r3(d['box'][0]), d['box'][4], r3(-d['box'][3]), r3(d['box'][2]), d['box'][5], r3(-d['box'][1])]} if d.get('box') else {}), **({'ax': 'z' if d['ax'] == 'y' else 'x'} if d.get('ax') else {})} for d in doors],
    anchors={k: [r3(v[0]), r3(v[2]), r3(-v[1]), r3(v[3])] for k, v in anchors.items()}, rooms=[[n, x0, r3(-y1), x1, r3(-y0)] for n, x0, y0, x1, y1 in rooms], poles=[[x, r3(H(x, y) - .4), -y] for x, y in poles],
    path=[[r3(pathx(y)), r3(H(pathx(y), y)), -y] for y in range(24, 236, 4)], pumps=[[x, -y] for y in ISL for x in PX], canopy=[CA[0], -CA[3], CA[2], -CA[1]])
pi = {}; sl = []; 
for s in slots: sl.append([s['p'], r3(s['x']), r3(s['z']), r3(-s['y']), s['dx'], -s['dy'], s['n'], s['s']])
data['slots'] = sl; json.dump(data, open(f'{REPO}/assets/world/world.json', 'w'), separators=(',', ':')); print('facings', len(sl), 'items', sum(s[6] for s in sl), 'colliders', len(cols), 'json', os.path.getsize(f'{REPO}/assets/world/world.json') // 1024, 'KB')
# ---------------------------------------------------------------- scene for baking / export
from PIL import Image, ImageDraw, ImageFilter
PXM = 2048 / 48; im = [Image.new('L', (2048, 1212), 0) for _ in range(4)]; dr = [ImageDraw.Draw(i) for i in im]; px = lambda x, y: ((x + 24) * PXM, (0 - y) * PXM)  # R paint, G oil, B tar seams, A puddles
for a, b_, c, d in LINES: dr[0].rectangle([*px(a, d), *px(c, b_)], fill=255)
for k, xx in enumerate((-15, 15)):  # faded direction arrows at the drives
    q = [(0, 2.0), (.55, .9), (.2, .9), (.2, -2), (-.2, -2), (-.2, .9), (-.55, .9)]; sg = 1 if k else -1; dr[0].polygon([px(xx + u, -21 + v * sg) for u, v in q], fill=170)
for x, y, s_ in STAINS:
    for _ in range(26): a = R.uniform(0, 6.28); d = R.random() ** .6 * s_ * .8; r_ = R.uniform(.05, .34) * s_; X, Y = px(x + math.cos(a) * d, y + math.sin(a) * d); dr[1].ellipse([X - r_ * PXM, Y - r_ * PXM, X + r_ * PXM, Y + r_ * PXM], fill=int(R.uniform(90, 230)))
for lane in (-8.2, -17.4): dr[1].line([px(-20, lane + .75), px(20, lane + .75)], fill=60, width=16); dr[1].line([px(-20, lane - .75), px(20, lane - .75)], fill=60, width=16)
for _ in range(34):
    x, y = R.uniform(-24, 24), R.uniform(-28, 0); a = R.choice([0, 1.57, R.uniform(0, 3)]); pts = []
    for _ in range(R.randint(12, 40)): pts.append(px(x, y)); a += R.gauss(0, .28); x += math.cos(a) * .35; y += math.sin(a) * .35
    dr[2].line(pts, fill=255, width=R.choice([2, 3, 4]))
yy, xx_ = np.mgrid[0:1212, 0:2048]; pu = np.array([[mn.fractal(Vector((i * .011, j * .011, 4.2)), 1, 2, 4) for i in range(0, 2048, 8)] for j in range(0, 1212, 8)]); pu = np.asarray(Image.fromarray(((np.clip((pu + .12) * 2.6, 0, 1)) * 255).astype(np.uint8)).resize((2048, 1212), Image.BICUBIC))
wear = np.array([[mn.fractal(Vector((i * .06, j * .06, 9)), 1, 2, 3) for i in range(0, 2048, 4)] for j in range(0, 1212, 4)]); wear = np.asarray(Image.fromarray((np.clip(.62 + wear * 1.1, 0, 1) * 255).astype(np.uint8)).resize((2048, 1212)), np.float32) / 255
ch = [np.asarray(im[0].filter(ImageFilter.GaussianBlur(.8)), np.float32) * wear, np.asarray(im[1].filter(ImageFilter.GaussianBlur(7)), np.float32), np.asarray(im[2].filter(ImageFilter.GaussianBlur(.6)), np.float32), pu]
Image.fromarray(np.dstack([np.asarray(c, np.float32).clip(0, 255).astype(np.uint8) for c in ch[:3]])).save(f'{REPO}/assets/tex/lot.webp', quality=88); Image.fromarray(pu).convert('L').save(f'{REPO}/assets/tex/puddle.webp', quality=85)
MATS = {}; EMIT = dict(neon_red=((1, .1, .04), 0), neon_amber=((1, .5, .1), 0))
def mat(n):
    if n in MATS: return MATS[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']; f = f'{REPO}/assets/tex/{n}_c.webp'; c = (.5, .5, .5)
    if os.path.exists(f): a = np.asarray(Image.open(f).convert('RGB').resize((16, 16)), np.float32) / 255; c = tuple(((a.mean((0, 1)) + .055) / 1.055) ** 2.4)
    elif n == 'paint': c = (.75, .74, .7)
    elif n in ('steel', 'chrome'): c = (.5, .5, .5)
    elif n == 'signs': c = (.45, .4, .32)
    elif n.startswith('light_'): c = (.8, .8, .8)
    nt = m.node_tree; va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Color'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs['A'].default_value = (*c, 1); nt.links.new(va.outputs['Color'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0; m.use_backface_culling = True; MATS[n] = m; return m
bpy.context.scene.name = 'world'; sc = bpy.context.scene; objs = G.flush(mat, pivots, sc.collection)
for o in list(sc.collection.objects):
    if o.name.startswith('terrain'): o.data.materials.append(mat('terrain'))
bpy.ops.object.select_all(action='DESELECT')
for o in [o for o in sc.collection.objects if o.type == 'FONT']:
    o.select_set(True); bpy.context.view_layer.objects.active = o; mn_ = 'neon_amber' if 'beer' in o.name else 'neon_red'; bpy.ops.object.convert(target='MESH'); o.data.materials.clear(); o.data.materials.append(mat(mn_)); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); md = o.modifiers.new('d', 'DECIMATE'); md.decimate_type = 'DISSOLVE'; md.angle_limit = .12; bpy.ops.object.modifier_apply(modifier='d'); o.name = 'dyn:' + o.name; o.select_set(False)
json.dump(dict(lights=lights, props=props), open(OUT + '.json', 'w')); 
tot = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.collection.objects if o.type == 'MESH'}; print({k: v for k, v in tot.items() if v > 900 or k in ('int', 'ext', 'glass', 'far')}, 'objects', len(tot), 'total', sum(tot.values()), 'mats', len(MATS))
bpy.ops.wm.save_as_mainfile(filepath=OUT)
