"""Path-traces the museum's light with Cycles. Input scene.bin (src/museum/light.ts exportScene); output lightmap.png, light.bin.
usage: bake-museum.py <workdir> <lightmap size> <samples>"""
import sys, os, json, struct, math, time, ctypes
import numpy as np
W, SIZE, SPP = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); T0 = time.time()
def log(*a): print(f'[{time.time() - T0:6.0f}s]', *a, flush=True)
f = open(os.path.join(W, 'scene.bin'), 'rb').read(); n = struct.unpack('<I', f[:4])[0]; H = json.loads(f[4:4 + n]); B = 4 + n
def arr(o, t, c, s): return np.frombuffer(f, t, c * s, B + o).reshape(-1, s) if s > 1 else np.frombuffer(f, t, c, B + o)
M = [dict(kind=m['kind'], name=m['name'], P=arr(m['pos'], 'f4', m['n'], 3), N=arr(m['nor'], 'f4', m['n'], 3), C=(arr(m['col'], 'u1', m['n'], 4)[:, :3] / 255.0) ** 2, I=arr(m['idx'], 'u4', m['m'], 1).reshape(-1, 3)) for m in H['meshes']]
Y = lambda v: np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)   # three.js (y up) → Blender (z up)

# ---------------------------------------------------------------- lightmap layout
import xatlas
LM = [m for m in M if m['kind'] == 'lm']
area = sum(0.5 * np.linalg.norm(np.cross(m['P'][m['I'][:, 1]] - m['P'][m['I'][:, 0]], m['P'][m['I'][:, 2]] - m['P'][m['I'][:, 0]]), axis=1).sum() for m in LM)
cache = os.path.join(W, f'atlas{SIZE}.npz'); key = str([(m['name'], len(m['P']), float(m['P'].sum())) for m in LM])
if os.path.exists(cache) and str(np.load(cache)['key']) == key: z = np.load(cache); UV = [(z[f'v{i}'], z[f'i{i}'], z[f'u{i}']) for i in range(len(LM))]
else:
    at = xatlas.Atlas()
    for m in LM: at.add_mesh(m['P'], m['I'], m['N'])
    co = xatlas.ChartOptions(); co.max_cost = 4.0; co.normal_deviation_weight = 4.0; co.max_iterations = 1
    dens = math.sqrt(SIZE * SIZE * 0.62 / area); ok = False
    for k in range(8):
        po = xatlas.PackOptions(); po.resolution = SIZE; po.padding = 3; po.bilinear = True; po.texels_per_unit = dens; po.create_image = False; po.max_chart_size = SIZE - 8
        at.generate(co, po); log('atlas', at.atlas_count, at.width, at.height, f'{dens:.1f} texels/m, {at.chart_count} charts, use {at.utilization if isinstance(at.utilization, float) else at.utilization}')
        if at.atlas_count == 1 and max(at.width, at.height) <= SIZE: ok = True; break
        dens *= 0.94
    assert ok; UV = [at[i] for i in range(len(LM))]; sx, sy = at.width / SIZE, at.height / SIZE; UV = [(v, i, u * np.array([sx, sy], 'f4')) for v, i, u in UV]
    np.savez(cache, key=key, **{f'{q}{i}': a for i, t in enumerate(UV) for q, a in zip('viu', t)})
log(f'{area:.0f} m2 of lightmapped surface')

# ---------------------------------------------------------------- scene
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; cy = S.cycles; cy.device = 'CPU'; cy.use_adaptive_sampling = False; cy.max_bounces = 7; cy.diffuse_bounces = 7; cy.glossy_bounces = 0; cy.transmission_bounces = 0; cy.sample_clamp_indirect = 12; cy.sample_clamp_direct = 0; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_light_tree = True; cy.blur_glossy = 1; S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ.get('THREADS', '4')); S.view_settings.view_transform = 'Raw'
def material(name, vc):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); t.links.new(d.outputs[0], o.inputs[0]); d.inputs[0].default_value = (0.8, 0.8, 0.8, 1)
    if vc: a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'albedo'; t.links.new(a.outputs[0], d.inputs[0])
    return m
mat = material('m', True)
def mesh(name, P, N, I, C, m):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', Y(P).astype('f4').ravel()); me.loops.add(I.size); me.loops.foreach_set('vertex_index', I.astype('i4').ravel()); me.polygons.add(len(I)); me.polygons.foreach_set('loop_start', np.arange(0, I.size, 3, 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(I), bool)); me.update(); me.validate(clean_customdata=False)
    if C is not None: a = me.color_attributes.new('albedo', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype('f4').ravel())
    if N is not None: me.normals_split_custom_set_from_vertices(Y(N).astype('f4'))
    me.materials.append(m); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def join(L):
    o, P, N, C, I = 0, [], [], [], []
    for m in L: P.append(m['P']); N.append(m['N']); C.append(m['C']); I.append(m['I'].astype('i8') + o); o += len(m['P'])
    return np.concatenate(P), np.concatenate(N), np.concatenate(C), np.concatenate(I)
# lightmapped part, with the new vertex split
o, P, N, C, I, U = 0, [], [], [], [], []
for m, (v, i, u) in zip(LM, UV): P.append(m['P'][v]); N.append(m['N'][v]); C.append(m['C'][v]); I.append(i.astype('i8') + o); U.append(u); o += len(v)
P, N, C, I, U = map(np.concatenate, (P, N, C, I, U)); lm = mesh('lm', P, N, I, C, mat); assert len(lm.data.polygons) == len(I); uv = lm.data.uv_layers.new(name='lm'); uv.data.foreach_set('uv', U[I.ravel()].astype('f4').ravel())
VC = [m for m in M if m['kind'] == 'vc']; vP, vN, vC, vI = join(VC)
solid = np.array([not m['name'].startswith('signs') for m in VC for _ in range(len(m['I']))]); mesh('vc', vP, vN, vI[solid], vC, mat)

# lights
lin = lambda h: [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)]
from mathutils import Vector, Matrix
def aim(o, p, d): d = Vector(d).normalized(); o.matrix_world = Matrix.Translation(Vector(p)) @ d.to_track_quat('-Z', 'Y').to_matrix().to_4x4()
B3 = lambda p: (p[0], -p[2], p[1])
def color(l, c): m = max(c); l.color = [x / m * .55 + .45 for x in c]   # cameras and eyes adapt to warm light; keep half of the tint
for l in H['lights']:
    c = lin(l['c'])
    if l['kind'] == 'spot':
        p, t = B3(l['p']), B3(l['t']); d = Vector(t) - Vector(p); q = bpy.data.lights.new('s', 'SPOT'); q.spot_size = math.radians(l['deg']); q.spot_blend = l['blend']; q.shadow_soft_size = l['r']; color(q, c); q.energy = l['e'] * 4 * math.pi * d.length_squared * math.pi / math.pi
    else:
        p, d = B3(l['p']), B3(l['d']); q = bpy.data.lights.new('a', 'AREA'); q.shape = 'RECTANGLE'; q.size, q.size_y = (l['w'], l['h']); color(q, c); q.energy = l['e'] * l['w'] * l['h']
        if abs(Vector(d).normalized().z) < 0.9: pass
    o = bpy.data.objects.new(q.name, q); S.collection.objects.link(o); aim(o, p, d)
    if l['kind'] == 'area' and abs(Vector(d).normalized().z) > 0.9: o.rotation_euler = (0 if d[2] < 0 else math.pi, 0, 0); o.location = p
TINT = dict(carboniferous=(.75, .95, .7), hellcreek=(1, .96, .85), catalhoyuk=(1, .95, .84), amarna=(1, .9, .74), athens=(.95, .97, 1), pompeii=(1, .94, .82), york=(.86, .93, 1))
for p in H['portals']:
    q = bpy.data.lights.new('p', 'AREA'); q.shape = 'RECTANGLE'; q.size, q.size_y = p['w'], p['h']; q.color = TINT[p['id']]; q.energy = 9 * p['w'] * p['h']; o = bpy.data.objects.new('p', q); S.collection.objects.link(o); n = Vector(B3((math.sin(p['ry']), 0, math.cos(p['ry'])))); aim(o, Vector(B3(p['p'])) + n * 0.03, n)
s = H['sun']; q = bpy.data.lights.new('sun', 'SUN'); q.angle = math.radians(1.2); color(q, s['col']); q.energy = max(s['col']) * 0.8; o = bpy.data.objects.new('sun', q); S.collection.objects.link(o); aim(o, (0, 0, 60), [-x for x in B3(s['dir'])])
# sky: cube faces → equirectangular
F = [np.array(x, 'f4').reshape(32, 32, 3) for x in H['sky']]; h, w = 64, 128; e = np.ones((h, w, 4), 'f4'); el = (np.arange(h) + 0.5) / h * math.pi - math.pi / 2; az = (np.arange(w) + 0.5) / w * 2 * math.pi - math.pi; a, b = np.meshgrid(az, el); D = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1); d3 = np.stack([D[..., 0], D[..., 2], -D[..., 1]], -1); ax = np.abs(d3).argmax(-1)
for k in range(6):
    i = k // 2; sg = 1 if k % 2 == 0 else -1; m = (ax == i) & (np.sign(d3[..., i]) == sg); v = d3[m]; q = np.abs(v[:, i]); sc, tc = [(-sg * v[:, 2], -v[:, 1]), (v[:, 0], sg * v[:, 2]), (sg * v[:, 0], -v[:, 1])][i]; x = np.clip(((sc / q + 1) * 16).astype(int), 0, 31); y = np.clip(((tc / q + 1) * 16).astype(int), 0, 31); e[m, :3] = F[k][y, x] * 0.8
im = bpy.data.images.new('sky', w, h, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(e.ravel()); wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; t = wd.node_tree; en = t.nodes.new('ShaderNodeTexEnvironment'); en.image = im; t.links.new(en.outputs[0], t.nodes['Background'].inputs[0]); wd.cycles.sampling_method = 'AUTOMATIC'
tex = bpy.data.images.new('bake', 8, 8, float_buffer=True)

# ---------------------------------------------------------------- receivers: one tiny triangle per sample point, invisible to light
white = material('white', False)
def points(P, N, spp, label):
    n = len(P); a = np.where(np.abs(N[:, [1]]) < 0.9, [[0., 1, 0]], [[1., 0, 0]]); u = np.cross(a, N); u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9; v = np.cross(N, u); r = 0.0015; Q = np.stack([P + u * r, P - u * r * .5 + v * r * .87, P - u * r * .5 - v * r * .87], 1).reshape(-1, 3); o = mesh(label, Q, None, np.arange(3 * n).reshape(-1, 3), None, white); assert len(o.data.polygons) == n
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(o, 'visible_' + k, False)
    at = o.data.color_attributes.new('out', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = at; bake(o, spp, 'VERTEX_COLORS'); x = np.empty(n * 12, 'f4'); at.data.foreach_get('color', x); bpy.data.objects.remove(o); log(label, n, 'points'); return x.reshape(n, 3, 4)[..., :3].mean(1)
def bake(o, spp, target): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; cy.samples = spp; cy.seed = 3; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target=target, margin=0, use_clear=True)
if os.environ.get('CAL'):   # spotlight / area check: expect e / pi at the target
    for l in [l for l in H['lights'] if l['kind'] == 'spot'][:6]: t = np.array([l['t']]); d = np.array(l['p']) - t[0]; d /= np.linalg.norm(d); log(l['e'] / math.pi, points(t + d * .6, np.array([d]), 256, 'cal'))
    sys.exit()

# light volume
from mathutils.bvhtree import BVHTree
lo, cell = np.array([-40., -6, -54]), 1.0; nv = (80, 24, 76); g = np.stack(np.meshgrid(*[np.arange(k) for k in nv], indexing='ij'), -1).reshape(-1, 3); G = lo + (g + 0.5) * cell
AP = np.concatenate([P, vP]); AI = np.concatenate([I, vI[solid] + len(P)]); bvh = BVHTree.FromPolygons(Y(AP).tolist(), AI.tolist()); X = [Vector(d).normalized() for d in [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (1, 1, 1), (-1, 1, 1), (1, -1, 1), (-1, -1, 1), (1, 1, -1), (-1, 1, -1), (1, -1, -1), (-1, -1, -1)]]
def inside(p):
    p = Vector(p); back = hit = 0
    for d in X:
        h = bvh.ray_cast(p, d, 60)
        if h[0] is None: continue
        hit += 1; back += h[1].dot(d) > 0
        if h[3] < 0.06: return True
    return hit < 5 or back > 3
good = np.array([not inside(p) for p in Y(G)]); log('probes', good.sum(), 'of', len(G)); ax6 = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], 'f8'); gp = G[good]; E6 = points(np.repeat(gp, 6, 0), np.tile(ax6, (len(gp), 1)), max(16, SPP), 'volume').reshape(-1, 6, 3)
mean = np.zeros((len(G), 3)); grad = np.zeros((len(G), 3, 3)); mean[good] = E6.mean(1); grad[good] = np.stack([(E6[:, 0] - E6[:, 1]) / 2, (E6[:, 2] - E6[:, 3]) / 2, (E6[:, 4] - E6[:, 5]) / 2], 1)
mean = mean.reshape(*nv, 3); grad = grad.reshape(*nv, 3, 3); ok = good.reshape(nv).astype('f8')
for _ in range(6):
    w = np.zeros(nv); ms = np.zeros_like(mean); gs = np.zeros_like(grad)
    for a in range(3):
        for s_ in (1, -1): r = np.roll(ok, s_, a); w += r; ms += np.roll(mean, s_, a) * r[..., None]; gs += np.roll(grad, s_, a) * r[..., None, None]
    f_ = (ok == 0) & (w > 0); mean[f_] = ms[f_] / w[f_][:, None]; grad[f_] = gs[f_] / w[f_][:, None, None]; ok = np.maximum(ok, f_)
rel = np.clip(grad / np.maximum(mean[..., None, :], 1e-4), -1, 1); Kv = float(np.percentile(mean[mean.max(-1) > 0], 99.9)); enc = np.zeros((nv[2], nv[1] * 4, nv[0], 4), 'u1'); enc[..., 3] = 255
T = lambda a: a.transpose(2, 1, 0, 3); enc[:, :nv[1], :, :3] = T(np.sqrt(np.clip(mean / Kv, 0, 1)) * 255 + .5).astype('u1')
for k in range(3): enc[:, nv[1] * (k + 1):nv[1] * (k + 2), :, :3] = T(rel[..., k, :] * 127.5 + 128).clip(0, 255).astype('u1')
log('volume scale', Kv, 'hall', mean[40, 8, 50], 'rotunda', mean[40, 8, 16])

# vertex light; buried vertices take the value of their neighbours
L = points(vP + vN * 0.004, vN / (np.linalg.norm(vN, axis=1, keepdims=True) + 1e-9), max(12, SPP * 2 // 3), 'vertices'); ix = np.clip(((vP + vN * .35 - lo) / cell).astype(int), 0, np.array(nv) - 1); ref = mean[ix[:, 0], ix[:, 1], ix[:, 2]].mean(1); bad = L.mean(1) < ref * 0.05; log('buried vertices', bad.sum())
ed = np.concatenate([vI[:, [0, 1]], vI[:, [1, 2]], vI[:, [2, 0]]]); ed = np.concatenate([ed, ed[:, ::-1]])
for it in range(5):
    w = np.zeros(len(L)); s_ = np.zeros_like(L); k = ~bad[ed[:, 1]]; np.add.at(w, ed[k, 0], 1); np.add.at(s_, ed[k, 0], L[ed[k, 1]]); f_ = bad & (w > 0); L[f_] = s_[f_] / w[f_][:, None] * 0.7; bad &= ~f_

# lightmap
im = bpy.data.images.new('lightmap', SIZE, SIZE, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; t = mat.node_tree; n_ = t.nodes.new('ShaderNodeTexImage'); n_.image = im; t.nodes.active = n_; n_.select = True; lm.data.uv_layers.active = uv
bake(lm, SPP, 'IMAGE_TEXTURES'); px = np.empty(SIZE * SIZE * 4, 'f4'); im.pixels.foreach_get(px); px = px.reshape(SIZE, SIZE, 4); cov = px[..., 3] > 0; img = px[..., :3].copy(); log('lightmap', cov.mean(), 'covered'); np.save(os.path.join(W, 'raw.npy'), px.astype('f2'))
def dilate(a, m, n):
    for _ in range(n):
        w = np.zeros(m.shape, 'f4'); s_ = np.zeros_like(a)
        for ax_ in (0, 1):
            for q in (1, -1): r = np.roll(m, q, ax_); w += r; s_ += np.roll(a, q, ax_) * r[..., None]
        f_ = ~m & (w > 0); a[f_] = s_[f_] / w[f_][:, None]; m = m | f_
    return a
img = dilate(img, cov.copy(), 6)
try:
    from denoise import run; img = run(img)
except Exception as ex: log('denoise failed', ex)
img[~cov] = 0; img = dilate(np.maximum(img, 0), cov.copy(), 8); Kl = float(np.percentile(img[cov].max(-1), 99.95)); log('lightmap scale', Kl, 'mean', img[cov].mean())
mip = np.sqrt(np.clip(img / Kl, 0, 1)); fill = mip[cov].mean(0); m8 = dilate(mip, mip.sum(-1) > 0, 4); m8[m8.sum(-1) == 0] = fill
# row 0 of the picture = v 0, as the page does not flip compressed textures
import zlib
def png(path, a): h_, w_, _ = a.shape; raw = np.c_[np.zeros((h_, 1), 'u1'), a.reshape(h_, -1)].tobytes(); ch = lambda t_, d_: struct.pack('>I', len(d_)) + t_ + d_ + struct.pack('>I', zlib.crc32(t_ + d_)); open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w_, h_, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 3)) + ch(b'IEND', b''))
png(os.path.join(W, 'lightmap.png'), (m8 * 255 + .5).clip(0, 255).astype('u1'))

# ---------------------------------------------------------------- write
blob = bytearray()
def put(a):
    b_ = np.ascontiguousarray(a).tobytes(); o_ = len(blob); blob.extend(b_); blob.extend(b'\0' * (-len(blob) % 4)); return [o_, a.size]
head = dict(version=1, lmK=Kl, lm=[dict(n=len(m['P']), v=put(v.astype('<u4')), i=put(i.astype('<u4').ravel()), uv=put((u * 65535 + .5).clip(0, 65535).astype('<u2').ravel())) for m, (v, i, u) in zip(LM, UV)], vc={}); o = 0
for m in VC: k = L[o:o + len(m['P'])]; o += len(m['P']); s_ = max(float(np.percentile(k.max(1), 99.8)), 1e-3); head['vc'][m['name']] = dict(n=len(k), at=put((np.sqrt(np.clip(k / s_, 0, 1)) * 255 + .5).astype('u1').ravel())[0], k=s_)
head['vol'] = dict(min=lo.tolist(), n=list(nv), cell=cell, at=0, k=Kv, data=put(enc.ravel())); h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4); open(os.path.join(W, 'light.bin'), 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob)); log('done', len(blob) / 1e6, 'MB')
