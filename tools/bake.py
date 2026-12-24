"""Path-traces the villa's lighting with Cycles.  bake.py <work> <cache> <pass: day|sun|lamp> <spp> [atlas divisor]
Writes work/bake_<pass>.npz with L (atlas radiance/albedo) and V (per-vertex)."""
import sys, os, math, json, pickle, time
import numpy as np, bpy
sys.path.insert(0, os.path.dirname(__file__)); from hiu import *
W, CACHE, PASS, SPP = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); DIV = int(sys.argv[5]) if len(sys.argv) > 5 else 1
G = pickle.load(open(W + '/house_geo.pkl', 'rb')); MAT = json.load(open(ROOT + '/assets/materials.json'))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
cy.device = 'CPU'; cy.samples = SPP; cy.use_adaptive_sampling = False; cy.max_bounces = 6; cy.diffuse_bounces = 6; cy.glossy_bounces = 0; cy.transmission_bounces = 0; cy.sample_clamp_indirect = 6; cy.caustics_reflective = cy.caustics_refractive = False; cy.use_denoising = False
if hasattr(cy, 'use_light_tree'): cy.use_light_tree = True
T3 = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], -1)
mats = {}
def bmat(name, col, emit=None):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name)
    if hasattr(m, 'use_nodes'): m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*[min(.8, c) for c in col[:3]], 1); nt.links.new(d.outputs[0], o.inputs[0]); mats[name] = m; return m
def mesh(name, P, I, mat, uv=None):
    me = bpy.data.meshes.new(name); n = len(P); f = len(I) // 3; me.vertices.add(n); me.vertices.foreach_set('co', T3(P).astype('f4').ravel()); me.loops.add(len(I)); me.loops.foreach_set('vertex_index', I.astype('i4')); me.polygons.add(f); me.polygons.foreach_set('loop_start', np.arange(0, len(I), 3, dtype='i4'))
    if uv is not None: l = me.uv_layers.new(name='LM'); l.uv.foreach_set('vector', uv[I].astype('f4').ravel())
    me.materials.append(mat); me.update(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
SKIP = ('glass', 'water', 'frost', 'emit', 'fire', 'tv', 'pc')
isskip = lambda m: MAT.get(m, {}).get('special') in SKIP
albedo = lambda m: [.068, .078, .048] if m == 'lawn' else MAT[m]['tint'] if not MAT[m].get('m') else [c * .7 for c in MAT[m]['tint']]
targets, VP, VN, t0 = [], [], [], time.time()
def sample_points(P, N, I):
    T = I.reshape(-1, 3); c = P[T].mean(1); acc = np.zeros_like(P); k = np.zeros(len(P))
    for j in range(3): np.add.at(acc, T[:, j], c); np.add.at(k, T[:, j], 1)
    d = acc / np.maximum(k, 1)[:, None] - P; L = np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; return P + d * np.minimum(.25, .03 / L) + N * .005
def lit(P, N, I): VP.append(sample_points(P, N, I)); VN.append(N)
counts = []
for (part, room, mat, kind), g in G['groups']:
    if kind == 'L': o = mesh(f'L_{room}_{mat}', g['P'], g['I'], bmat(mat, albedo(mat)), g['L']); targets.append(o)
    else:
        if not isskip(mat): mesh(f'V_{part}_{room}_{mat}', g['P'], g['I'], bmat(mat, albedo(mat)))
        if kind == 'V': lit(g['P'], g['N'], g['I']); counts.append(len(g['P']))
packs = {}
for p in G['place']:
    if p['m'] not in packs: packs[p['m']] = read_pack(f"{ROOT}/assets/models/{p['m']}.bin")
    h, prim = packs[p['m']]; vs = h['variants']; vs = [vs[p['v']]] if 'v' in p else vs[:1]
    for v in vs:
        for e in v['prims']:
            r = prim(e); m = h['mats'][str(e['mat'])]; P = rot_y(r['P'] * p['s'], p['ry']) + np.array(p['p']); N = rot_y(r['N'], p['ry'])
            if p['st'] and not m.get('glass'): mesh('F_' + p['m'], P, r['I'], bmat('F_' + m['name'], m.get('avg', [.5, .5, .5]) if m.get('metal', 0) < .5 else [.3, .3, .3]))
            lit(P, N, r['I']); counts.append(len(P))
VP, VN = np.concatenate(VP), norm(np.concatenate(VN)); n = len(VP); w = 1024; hgt = math.ceil(n / w)
up = np.where(np.abs(VN[:, 1:2]) < .9, [[0, 1, 0]], [[1, 0, 0]]); a = norm(np.cross(up, VN)); b = np.cross(VN, a); s = .002
Q = np.stack([VP - a * s - b * s, VP + a * s - b * s, VP + b * s], 1).reshape(-1, 3); ix = np.arange(n); cx, cyy = (ix % w + .5) / w, (ix // w + .5) / hgt
uv = np.stack([np.stack([cx - .45 / w, cyy - .45 / hgt], -1), np.stack([cx + .45 / w, cyy - .45 / hgt], -1), np.stack([cx, cyy + .45 / hgt], -1)], 1).reshape(-1, 2)
prox = mesh('PROX', Q, np.arange(3 * n), bmat('prox', [.5, .5, .5]), uv)
print('scene', round(time.time() - t0, 1), 's; vertices to light', n, flush=True)

# ---- light rigs
wd = bpy.data.worlds.new('w'); sc.world = wd
if hasattr(wd, 'use_nodes'): wd.use_nodes = True
bg = wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground')
out = wd.node_tree.nodes.get('World Output') or wd.node_tree.nodes.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[1].default_value = 0
SKY = json.load(open(ROOT + '/assets/sky/house.json'))
def light(ty, name, loc, energy, color, **k):
    d = bpy.data.lights.new(name, ty); d.energy = energy; d.color = color
    for a, v in k.items():
        if a not in ('rot', 'tgt'): setattr(d, a, v)
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = (loc[0], -loc[2], loc[1])
    if 'tgt' in k: from mathutils import Vector; t = k['tgt']; o.rotation_euler = Vector((t[0], -t[2], t[1])).to_track_quat('-Z', 'Y').to_euler()
    return o
sd = SKY['sun_dir']
if PASS in ('day', 'sun'): light('SUN', 'sun', (0, 50, 0), SKY['sun_e'][1] and max(SKY['sun_e']), [c / max(SKY['sun_e']) for c in SKY['sun_e']], angle=.0, tgt=[-c for c in sd])
if PASS == 'day':
    im = np.load(W + '/sky_house.npy').astype('f4'); H, Wd = im.shape[:2]; img = bpy.data.images.new('sky', Wd, H, float_buffer=True); px = np.ones((H, Wd, 4), 'f4'); px[..., :3] = im[::-1]; img.pixels.foreach_set(px.ravel()); t = wd.node_tree.nodes.new('ShaderNodeTexEnvironment'); t.image = img; img.colorspace_settings.name = 'Non-Color'
    m = wd.node_tree.nodes.new('ShaderNodeMapping'); tc = wd.node_tree.nodes.new('ShaderNodeTexCoord'); wd.node_tree.links.new(tc.outputs['Generated'], m.inputs[0]); wd.node_tree.links.new(m.outputs[0], t.inputs[0]); wd.node_tree.links.new(t.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1
    for ax, c, a0, a1, y0, y1, sg in G['extra']['skyports']:
        if ax == 'y': o = light('AREA', 'port', ((a0 + a1) / 2, c, (y0 + y1) / 2), 1, (1, 1, 1), shape='RECTANGLE', size=a1 - a0, size_y=y1 - y0, tgt=(0, -1, 0))
        else:
            mid = (c, (y0 + y1) / 2, (a0 + a1) / 2) if ax == 'x' else ((a0 + a1) / 2, (y0 + y1) / 2, c); o = light('AREA', 'port', mid, 1, (1, 1, 1), shape='RECTANGLE', size=a1 - a0, size_y=y1 - y0, tgt=(sg, 0, 0) if ax == 'x' else (0, 0, sg))
        o.data.cycles.is_portal = True
if PASS == 'lamp':
    warm, cool = (1, .87, .71), (1, .97, .93); K = .25  # overall lamp level relative to daylight
    for i, l in enumerate(G['lights']):
        k, wt, nm = l['k'], l['w'], f'l{i}'
        if k == 'spot': light('SPOT', nm, l['p'], K * wt * 11, warm, spot_size=1.9, spot_blend=.9, shadow_soft_size=.035, tgt=(0, -1, 0))
        elif k == 'point': light('POINT', nm, l['p'], K * wt * 1.15, warm, shadow_soft_size=l['r'])
        elif k == 'step': light('POINT', nm, l['p'], K * wt * 1.2, warm, shadow_soft_size=.03)
        elif k == 'fire': light('AREA', nm, l['p'], K * wt * 1.2, (1, .38, .1), shape='RECTANGLE', size=1.1, size_y=.3, tgt=(1, -.1, 0))
        elif k == 'pool': light('AREA', nm, l['p'], K * wt * 1.6, (.45, .85, 1), shape='DISK', size=.3, tgt=(0, -.1, 1))
        elif k == 'strip':
            a, b = np.array(l['a']), np.array(l['b']); d = b - a; o = light('AREA', nm, (a + b) / 2, K * wt * 1.6, cool if l.get('cool') else warm, shape='RECTANGLE', size=np.linalg.norm(d), size_y=.05, tgt=(0, -1, 0))
            if abs(d[2]) > abs(d[0]): o.rotation_euler.rotate_axis('Z', math.pi / 2)
        elif k == 'cove':
            x0, z0, x1, z1 = l['r']; per = 2 * (x1 - x0 + z1 - z0)
            for c, L, h in ((((x0 + x1) / 2, z0 + .03), x1 - x0, 0), (((x0 + x1) / 2, z1 - .03), x1 - x0, 0), ((x0 + .03, (z0 + z1) / 2), z1 - z0, 1), ((x1 - .03, (z0 + z1) / 2), z1 - z0, 1)):
                o = light('AREA', nm, (c[0], l['y'] - .06, c[1]), K * wt * .55 * 2 * L / per, warm, shape='RECTANGLE', size=L, size_y=.03, tgt=(0, 1, 0))
                if h: o.rotation_euler.rotate_axis('Z', math.pi / 2)
def bake(objs, w, h, filt):
    img = bpy.data.images.new('b', w, h, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'; px = np.zeros(w * h * 4, 'f4'); img.pixels.foreach_set(px)
    seen = set()
    for o in objs:
        m = o.data.materials[0]
        if m.name not in seen: seen.add(m.name); nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; m.node_tree.nodes.active = nd
    for o in bpy.context.selected_objects: o.select_set(False)
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs): bpy.ops.object.join()
        o = objs[0]
    else: o = objs[0]
    o.select_set(True); bpy.context.view_layer.objects.active = o; t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=filt, margin=0, use_clear=False); img.pixels.foreach_get(px); print(PASS, w, h, 'baked in', round(time.time() - t, 1), 's', flush=True); return px.reshape(h, w, 4).copy()
f = {'DIRECT'} if PASS == 'sun' else {'DIRECT', 'INDIRECT'}
cy.samples = SPP * 2; V = bake([prox], w, hgt, f).reshape(-1, 4)[:n, :3]; np.savez(f'{W}/bake_{PASS}_v.npz', V=V, counts=np.array(counts))
cy.samples = SPP; S = 2048 // DIV; L = bake(targets, S, S, f); np.savez(f'{W}/bake_{PASS}_l.npz', L=L)
