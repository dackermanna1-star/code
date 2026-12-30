"""Pack the lit apartment for the game: python export_apartment.py <workdir> <bakedir> <outdir>
apartment.json  materials, mesh table, light probes
apartment.bin   positions f32, normals i8, uv f32, lightmap uv u16 or irradiance u8, indices u32
tex/*.webp      surfaces; lm_A/lm_B.webp lightmaps; env_*.webp reflections; img/* pictures"""
import sys, os, json, math
import bpy, numpy as np
from PIL import Image, ImageDraw
import pyoidn
from scipy import ndimage
WD, BD, OUT = [os.path.abspath(a) for a in sys.argv[1:4]]; os.makedirs(OUT + '/tex', exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=BD + '/apt.blend'); sc = bpy.context.scene
# irradiance is stored as sqrt(E/scale) in 8 bits; a little noise hides the steps
rng = np.random.default_rng(1); SC = {}
def pyoidn_(a): return pyoidn.denoise(np.ascontiguousarray(a.astype(np.float32)), hdr=True, filter_type='RTLightmap')
def enc(a, scale): return np.sqrt(np.clip(a / scale, 0, 1))
def inside(g, n, k=4):
    """Texels that lie wholly on a surface. The ones on a chart's edge sample behind the wall and come out ragged, so they are refilled from these."""
    im = Image.new('L', (n * k, n * k)); dr = ImageDraw.Draw(im)
    for o in sc.objects:
        if o.type != 'MESH' or o['bake'] != g: continue
        me = o.data; me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', t); u = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['LM'].data.foreach_get('uv', u); u = u.reshape(-1, 2)[t].reshape(-1, 6) * n * k - .5
        for q in u: dr.polygon([(q[0], q[1]), (q[2], q[3]), (q[4], q[5])], fill=255)
    return (np.asarray(im).reshape(n, k, n, k).mean((1, 3)) / 255)
def grow(a, ok, steps):
    a = np.where(ok[..., None], a, 0).astype(np.float32); ok = ok.astype(np.float32)
    for _ in range(steps):
        s = np.zeros_like(a); w = np.zeros_like(ok); P = np.pad(a, ((1, 1), (1, 1), (0, 0))); W = np.pad(ok, 1)
        for dy in (0, 1, 2):
            for dx in (0, 1, 2): s += P[dy:dy + a.shape[0], dx:dx + a.shape[1]]; w += W[dy:dy + a.shape[0], dx:dx + a.shape[1]]
        new = (ok == 0) & (w > 0); a[new] = s[new] / w[new][:, None]; ok[new] = 1
    return a, ok > 0
for g in 'AB':
    a = np.load(f'{BD}/{g}_all.npy') + np.load(f'{BD}/{g}_key.npy'); a = np.nan_to_num(a, posinf=0); n = a.shape[0]; cov = inside(g, n); lum = a.sum(2) > 0
    if (cov[::-1] > .9)[lum].mean() > (cov > .9)[lum].mean(): cov = cov[::-1]
    core = cov > .97; near = grow(np.zeros((n, n, 1)), core, 2)[1]; core |= (cov > .4) & ~near; lab, m = ndimage.label(core); keep = np.zeros_like(core); thin = []
    for k, (sy, sx) in enumerate(ndimage.find_objects(lab), 1):
        c = lab[sy, sx] == k; fill = c.mean(); short = c.sum() / max(c.shape)      # mean width of the chart in texels
        if short < 22: thin.append((k, sy, sx)); e = ndimage.binary_erosion(np.pad(c, 1), iterations=1)[1:-1, 1:-1]; keep[sy, sx] |= e if e.sum() > .3 * c.sum() else c
        else: keep[sy, sx] |= ndimage.binary_erosion(np.pad(c, 1), iterations=4)[1:-1, 1:-1]
    raw = grow(a, core, 8)[0]; own = pyoidn_(raw); a, _ = grow(own, keep, 14)              # denoise first: growing single noisy texels would only smear them
    hid = core & ~keep & (a.sum(2) < .35 * own.sum(2)); hid = ndimage.binary_dilation(hid, iterations=2) & core & ~keep; a[hid] = own[hid]      # the middle lies under something: its rim knows better
    for k, sy, sx in thin:                                                              # mouldings and skirting: only a few texels wide, so take the light along their length
        c = lab[sy, sx] == k; t = a[sy, sx]; r = raw[sy, sx]; w = c.astype(np.float32); sg = (14, 3) if c.shape[0] > c.shape[1] else (3, 14); f = np.stack([ndimage.gaussian_filter(np.minimum(r[..., q], np.percentile(r[..., q][c], 92)) * w, sg) for q in range(3)], 2) / np.maximum(ndimage.gaussian_filter(w, sg), 1e-6)[..., None]; t[c] = f[c]
    print('LM', g, 'covered', round(float((cov > .9).mean()), 3), 'kept', round(float(core.mean()), 3)); d = grow(a, core, 8)[0]; s = SC[g] = float(np.percentile(d, 99.9)); e = enc(d, s) * 255 + rng.uniform(-.5, .5, d.shape); Image.fromarray(np.clip(e + .5, 0, 255).astype(np.uint8)).save(f'{OUT}/lm_{g}.webp', quality=93, method=6)
V = np.load(BD + '/V.npz'); PJ = json.load(open(BD + '/probes.json'))
# ---- materials
IM = {}
def save_tex(img, kind, size, alpha=None):
    key = (img.name, kind, size)
    if key in IM: return IM[key]
    p = bpy.path.abspath(img.filepath); 
    if os.path.exists(p): im = Image.open(p)
    else: w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); im = Image.fromarray((np.clip(a.reshape(h, w, 4)[::-1], 0, 1) * 255).astype(np.uint8))
    im = im.convert('RGBA' if alpha else 'RGB'); m = max(im.size)
    if m > size: im = im.resize((im.width * size // m, im.height * size // m), Image.LANCZOS)
    n = f'tex/{len(IM):02d}_{"".join(c if c.isalnum() else "_" for c in os.path.splitext(os.path.basename(img.name))[0])[:28]}.webp'; im.save(f'{OUT}/{n}', quality={'n': 86, 'c': 82, 'r': 74}[kind], method=6, exact=False); IM[key] = n; return n
BIG = ('floor', 'rug', 'counter', 'paint', 'tiles', 'sofa', 'walnut'); MIDS = ('modern_arm_chair', 'mid_century', 'coffee_table', 'wooden_cabinet', 'dining_chair', 'drawer_cabinet', 'side_table_01', 'potted_plant_01', 'suitcase')
def trace(sock, want):
    """Walk back to an image; gather a multiply tint on the way."""
    tint = [1, 1, 1]
    for _ in range(8):
        if not sock.is_linked: return None, tint
        n = sock.links[0].from_node
        if n.type == 'TEX_IMAGE': return n.image, tint
        if n.type == 'MIX':
            c = n.inputs[7].default_value if not n.inputs[7].is_linked else n.inputs[6].default_value; tint = [tint[i] * c[i] for i in range(3)]; sock = n.inputs[6] if n.inputs[6].is_linked else n.inputs[7]
        elif n.type in ('SEPARATE_COLOR', 'SEPRGB', 'NORMAL_MAP'): sock = n.inputs['Color'] if 'Color' in n.inputs else n.inputs[0]
        elif n.type in ('MATH', 'VALTORGB', 'GAMMA', 'HUE_SAT'): sock = [i for i in n.inputs if i.is_linked][0]
        else: return None, tint
    return None, tint
MT = {}; ML = []
def material(m):
    if m.name in MT: return MT[m.name]
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); I = b.inputs; d = {'name': m.name}; isph = any(k in m.name for k in MIDS); size = 1024 if m.name in BIG or isph else 512
    im, t = trace(I['Base Color'], 'c'); al = I['Alpha']; cut = False
    if im: 
        ai, _ = trace(al, 'a') if al.is_linked else (None, 0); cut = ai is not None and ai == im; d['map'] = save_tex(im, 'c', size, cut); d['color'] = [round(float(x), 4) for x in t]
    else: d['color'] = [round(float(x), 4) for x in I['Base Color'].default_value[:3]]
    if cut: d['cut'] = 1
    elif not al.is_linked and al.default_value < .99: d['alpha'] = round(al.default_value, 3)
    r, _ = trace(I['Roughness'], 'r'); mt, _ = trace(I['Metallic'], 'm')
    if r: d['rm'] = save_tex(r, 'r', size // 2); d['rough'] = 1; d['metal'] = 1 if mt else round(I['Metallic'].default_value, 3)
    else: d['rough'] = round(I['Roughness'].default_value, 3); d['metal'] = round(I['Metallic'].default_value, 3)
    n, _ = trace(I['Normal'], 'n')
    if n: d['nor'] = save_tex(n, 'n', size); d['ns'] = round(I['Normal'].links[0].from_node.inputs['Strength'].default_value, 3)
    e = I['Emission Strength'].default_value; ec = I['Emission Color']
    if e > 0 and m.name.startswith(('shade', 'led', 'downlight')): d['emit'] = [round(float(x * e), 3) for x in ec.default_value[:3]]
    if m.name.startswith('img:'): d['picture'] = m.name[4:]
    MT[m.name] = len(ML); ML.append(d); return MT[m.name]
# ---- meshes: bucket by (moving part or room, light group, material)
def zone(c): return 'landing' if c[1] < -3.67 else 'hall' if c[1] < 0 else 'kitchen' if c[0] > 6.2 else 'living'
B = {}
for o in sc.objects:
    if o.type != 'MESH' or o['bake'] == 'P': continue
    me = o.data; me.calc_loop_triangles(); T = me.loop_triangles; nt = len(T); g = o['bake']; mw = np.array(o.matrix_world); nl = len(me.loops)
    lp = np.empty(nt * 3, np.int32); T.foreach_get('loops', lp); mi = np.empty(nt, np.int32); T.foreach_get('material_index', mi); vi = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]; nr = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3) @ np.linalg.inv(mw[:3, :3]); nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
    uv = np.empty(nl * 2, np.float32); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    if g in 'AB': l2 = np.empty(nl * 2, np.float32); me.uv_layers['LM'].data.foreach_get('uv', l2); l2 = l2.reshape(-1, 2)
    elif g == 'V':
        l2 = V[o.name].astype(np.float32)   # average the corners that share a vertex and face the same way
        k = np.concatenate([vi[:, None], np.round(nr * 1.5).astype(np.int32)], 1); _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); cnt = np.bincount(inv); l2 = np.stack([np.bincount(inv, l2[:, c]) / cnt for c in range(3)], 1)[inv]
    else: l2 = np.zeros((nl, 2), np.float32)
    lp = lp.reshape(-1, 3); cen = co[vi[lp]].mean(1); mv = o.get('move'); rgb = None
    for s in np.unique(mi):
        m = o.material_slots[s].material; f = mi == s; z = np.array(['kitchen'] * nt, object)
        if mv: zs = np.array([mv] * nt, object)
        else: zs = np.where(cen[:, 1] < -3.67, 'landing', np.where(cen[:, 1] < 0, 'hall', np.where(cen[:, 0] > 6.2, 'kitchen', 'living'))).astype(object)
        if m.name in ('paper', 'env'): zs[:] = 'letter'      # the letter and suitcase move in the story, so they keep their own meshes
        elif o.name.startswith('SUITCASE'): zs[:] = 'suitcase'
        for zz in np.unique(zs[f]):
            t = lp[f & (zs == zz)].ravel(); B.setdefault((zz, g, material(m)), []).append((co[vi[t]], nr[t], uv[t], l2[t]))
ORG = {'frontdoor': (4.954, -3.665, 0), 'record': (1.58, 5.10, .785), 'suitcase': (4.76, -.44, 0)}; vmax = SC['V'] = float(np.percentile(np.concatenate([p[3] for k, v in B.items() if k[1] == 'V' for p in v]), 99.8))
buf = bytearray(); MS = []; tot = 0
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for (z, g, m), parts in sorted(B.items(), key=lambda k: (k[0][0], k[0][1], k[0][2])):
    P, N, U, L = [np.concatenate([p[i] for p in parts]).astype(np.float32) for i in range(4)]; o = ORG.get(z, (0, 0, 0)); P = P - np.array(o, np.float32)
    P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    p4 = np.round(P * 5e3).astype(np.int32); n8 = np.clip(np.round(N * 127), -127, 127).astype(np.int8); u4 = np.round(U * 4096).astype(np.int32)
    l = np.clip(np.round(L * 65535), 0, 65535).astype(np.int32) if g in 'AB' else np.clip(np.round(enc(L, vmax) * 255), 0, 255).astype(np.int32) if g == 'V' else np.zeros((len(P), 1), np.int32)
    key = np.concatenate([p4, n8.astype(np.int32), u4] + ([l] if g != 'V' else []), 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); n = len(first)
    d = {'zone': z, 'g': g, 'm': m, 'n': n, 'i': len(inv), 'o': [round(o[0], 4), round(o[2], 4), round(-o[1], 4)]}; d['p'] = put(P[first].astype('<f4')); d['nr'] = put(np.concatenate([n8[first], np.zeros((n, 1), np.int8)], 1)); d['uv'] = put(U[first].astype('<f4'))
    if g in 'AB': d['l'] = put(l[first].astype('<u2'))
    if g == 'V': c = np.stack([np.bincount(inv, l[:, i]) / np.bincount(inv) for i in range(3)], 1); d['l'] = put(np.concatenate([np.round(c), np.full((n, 1), 255)], 1).astype(np.uint8))
    d['ix'] = put(inv.astype('<u4') if n > 65535 else inv.astype('<u2')); d['i32'] = int(n > 65535); MS.append(d); tot += len(inv) // 3
open(OUT + '/apartment.bin', 'wb').write(buf)
# ---- probes: irradiance as 9 SH coefficients per colour, evaluated directly on the normal (game axes)
o = bpy.data.objects['PROBES']; me = o.data; vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); nv = PJ['verts']; E = np.stack([np.bincount(vi, V['PROBES'][:, c]) / np.bincount(vi) for c in range(3)], 1).reshape(PJ['n'], nv, 3)
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(PJ['n'], nv, 3); d = co - co.mean(1, keepdims=True); d /= np.linalg.norm(d, axis=2, keepdims=True); x, y, z = d[0][:, 0], d[0][:, 2], -d[0][:, 1]
Y = np.stack([np.ones_like(x), y, z, x, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y], 1); inv = np.linalg.pinv(Y); sh = np.einsum('kv,pvc->pkc', inv, E)
json.dump({'scale': {k: round(v * math.pi, 5) for k, v in SC.items()}, 'materials': ML, 'meshes': MS, 'probes': {'grids': PJ['grids'], 'z': [.95, 1.6], 'sh': [round(float(v) * math.pi, 4) for v in sh.ravel()]}}, open(OUT + '/apartment.json', 'w'), separators=(',', ':'))
# ---- reflections
for n in ('living', 'kitchen', 'hall'):
    im = bpy.data.images.load(f'{BD}/env_{n}.exr'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3]; Image.fromarray((enc(np.clip(a, 0, 12), 12) * 255 + .5).astype(np.uint8)).save(f'{OUT}/env_{n}.webp', quality=90)
print('PACK tris', tot, 'meshes', len(MS), 'mats', len(ML), 'bin MB', round(len(buf) / 1e6, 2), 'tex MB', round(sum(os.path.getsize(f'{OUT}/tex/{f}') for f in os.listdir(OUT + '/tex')) / 1e6, 2), 'scale', SC)
