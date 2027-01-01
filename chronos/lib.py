"""Blender-side toolkit: assets, materials, terrain, scattering, plate rendering (Cycles CPU)."""
import bpy, os, sys, math, json, random, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import timeline as TL
SP = os.environ.get('CHRONOS_WORK', '/tmp/claude-0/s/776947858829/scratchpad'); AS = SP + '/assets'
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- scene
def reset(samples=64, w=1920, h=1080, bounces=6):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
    S.render.engine = 'CYCLES'; c = S.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'FAST'
    c.max_bounces = bounces; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 4; c.transparent_max_bounces = 24; c.volume_bounces = 0
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 8; c.sample_clamp_direct = 0
    c.pixel_filter_type = 'BLACKMAN_HARRIS'; c.filter_width = 1.3; c.texture_limit_render = '2048'
    S.render.resolution_x, S.render.resolution_y = w, h; S.render.use_persistent_data = True; S.view_settings.view_transform = 'Raw'
    S.render.film_transparent = False; return S
def img(path, data=False):
    im = bpy.data.images.load(path, check_existing=True)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im
class N:                      # terse node-graph builder
    def __init__(s, tree): s.t = tree; s.n = tree.nodes; s.l = tree.links
    def __call__(s, typ, inp=None, **kw):
        n = s.n.new(typ)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in (inp or {}).items(): s.set(n, k, v)
        return n
    def set(s, n, k, v):
        sk = n.inputs[k]
        if isinstance(v, bpy.types.NodeSocket): s.l.new(v, sk)
        elif isinstance(v, bpy.types.Node): s.l.new(v.outputs[0], sk)
        else: sk.default_value = v
    def m(s, op, a, b=0., c=0., clamp=False):
        n = s.n.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b, c)): s.set(n, i, v)
        return n.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        n = s.n.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; s.set(n, 0, f); s.set(n, 6, col(a)); s.set(n, 7, col(b)); return n.outputs[2]
    def ramp(s, f, pts, interp='LINEAR'):
        n = s.n.new('ShaderNodeValToRGB'); s.set(n, 0, f); e = n.color_ramp; e.interpolation = interp
        while len(e.elements) < len(pts): e.elements.new(.5)
        for el, (p, c) in zip(e.elements, pts): el.position = p; el.color = (c, c, c, 1) if isinstance(c, (int, float)) else (*c[:3], 1)
        return n.outputs[0]
    def noise(s, vec, scale, detail=5, rough=.55, dist=0.):
        n = s('ShaderNodeTexNoise', {'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}); 
        if vec is not None: s.set(n, 'Vector', vec)
        return n.outputs[0]
def col(c): return c if isinstance(c, (bpy.types.NodeSocket, bpy.types.Node)) else ((*c, 1) if len(c) == 3 else c)
def new_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); g = N(m.node_tree)
    b = g('ShaderNodeBsdfPrincipled'); o = g('ShaderNodeOutputMaterial', {'Surface': b}); return m, g, b
def tex(g, tid, kind, vec, box=False, blend=.25):
    p = f'{AS}/tex/{tid}/{kind}.jpg'; n = g('ShaderNodeTexImage'); n.image = img(p, kind != 'diff'); g.set(n, 'Vector', vec)
    if box: n.projection = 'BOX'; n.projection_blend = blend
    return n.outputs[0]
def pbr(g, tid, size, box=False, vec=None, rot=0., bump=1., tint=None, sat=1., val=1., detile=True, disp_d=.02):
    """world-space PBR set -> (color, rough, height). De-tiled by noise-mixing two rotated scales."""
    if vec is None: vec = g('ShaderNodeNewGeometry').outputs['Position']
    def smp(sz, r, off):
        mp = g('ShaderNodeMapping', {'Vector': vec, 'Scale': (1 / sz,) * 3, 'Rotation': (0, 0, r), 'Location': (off, off * .7, 0)}).outputs[0]
        return [tex(g, tid, k, mp, box) for k in ('diff', 'rough', 'disp')]
    a = smp(size, rot, 0)
    if detile:
        b = smp(size * 1.37, rot + 2.1, .37); f = g.ramp(g.noise(vec, .9 / size, 3), [(.42, 0), (.58, 1)])
        a = [g.mix(f, x, y) for x, y in zip(a, b)]
    c, r, h = a
    if sat != 1 or val != 1: c = g('ShaderNodeHueSaturation', {'Saturation': sat, 'Value': val, 'Color': c}).outputs[0]
    if tint: c = g.mix(1., c, tint, 'MULTIPLY')
    return c, r, h
def bump(g, h, strength, dist, normal=None):
    n = g('ShaderNodeBump', {'Height': h, 'Strength': strength, 'Distance': dist})
    if normal is not None: g.set(n, 'Normal', normal)
    return n.outputs[0]

# ---------------------------------------------------------------- assets
def ph(aid, pat='', lod=None, maxn=99):
    """append Poly Haven meshes whose name contains pat (and _LOD{lod} if given)"""
    path = f'{AS}/model/{aid}/{aid}.blend'
    with bpy.data.libraries.load(path) as (f, t):
        names = [n for n in f.objects if all(p in n for p in pat.split('*')) and (lod is None or f'LOD{lod}' in n)]; t.objects = names[:maxn]
    obs = [o for o in t.objects if o and o.type == 'MESH']
    for o in obs:
        o.modifiers.clear(); o.parent = None; o.location = (0, 0, 0); o.animation_data_clear()
        for im in {n.image for m in o.data.materials if m for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image}:
            p = bpy.path.abspath(im.filepath, library=None)
            if not os.path.exists(p): im.filepath = f'{AS}/model/{aid}/textures/' + os.path.basename(im.filepath.replace('\\', '/'))
    return obs
def link(o, hide=False, loc=None, rot=None, scale=None):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    if loc is not None: o.location = loc
    if rot is not None: o.rotation_euler = rot
    if scale is not None: o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    o.hide_render = hide; return o
def inst(o, loc, rz=0., s=1., rx=0., ry=0.):
    c = o.copy(); link(c); c.hide_render = False; c.location = loc; c.rotation_euler = (o.rotation_euler[0] + rx, o.rotation_euler[1] + ry, rz)
    c.scale = [a * (s if isinstance(s, (int, float)) else s[i]) for i, a in enumerate(o.scale)]; return c
def mesh(name, v, f, mat=None, smooth=True, uv=None, attrs=None):
    """fast mesh from numpy: v (n,3); f (m,3|4) int array (or list of such)"""
    me = bpy.data.meshes.new(name); fs = f if isinstance(f, list) else [f]; v = np.asarray(v, np.float32)
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    idx = np.concatenate([x.ravel() for x in fs]).astype(np.int32); cnt = np.concatenate([np.full(len(x), x.shape[1]) for x in fs]).astype(np.int32)
    me.loops.add(len(idx)); me.loops.foreach_set('vertex_index', idx); me.polygons.add(len(cnt))
    me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(cnt)[:-1]]).astype(np.int32)); me.polygons.foreach_set('loop_total', cnt)
    me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.full(len(cnt), smooth))
    if uv is not None: l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uv, np.float32)[idx].ravel())
    for k, a in (attrs or {}).items():
        at = me.attributes.new(k, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.asarray(a, np.float32))
    me.validate(); o = bpy.data.objects.new(name, me)
    if mat: me.materials.append(mat)
    return o
def scatter(name, protos, P, scale, rotz=None, tilt=None, pick=None, normal_rot=None):
    """memory-light instancing through geometry nodes. protos: objects sharing one collection; P (n,3)"""
    n = len(P); rotz = rng.uniform(0, 2 * math.pi, n) if rotz is None else rotz; tilt = np.zeros((n, 2)) if tilt is None else tilt
    R = normal_rot if normal_rot is not None else np.c_[tilt, rotz]; pick = rng.integers(0, len(protos), n) if pick is None else pick
    cl = bpy.data.collections.new(name + '_src')
    for i, o in enumerate(protos):
        c = o.copy(); c.name = f'{name}_{i:03d}'; c.location = (0, 0, 0); cl.objects.link(c)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', np.asarray(P, np.float32).ravel())
    a = me.attributes.new('irot', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', R.astype(np.float32).ravel())
    s3 = np.repeat(np.asarray(scale, np.float32)[:, None], 3, 1) if np.ndim(scale) == 1 else np.asarray(scale, np.float32)
    a = me.attributes.new('iscl', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', s3.ravel())
    a = me.attributes.new('ipick', 'INT', 'POINT'); a.data.foreach_set('value', np.asarray(pick, np.int32))
    o = bpy.data.objects.new(name, me); link(o)
    t = bpy.data.node_groups.new(name, 'GeometryNodeTree'); t.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); t.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    g = N(t); gi = g('NodeGroupInput'); go = g('NodeGroupOutput')
    ci = g('GeometryNodeCollectionInfo', {'Separate Children': True, 'Reset Children': False}); ci.inputs['Collection'].default_value = cl
    def at(nm, ty): x = g('GeometryNodeInputNamedAttribute', data_type=ty); x.inputs['Name'].default_value = nm; return x.outputs[0]
    ip = g('GeometryNodeInstanceOnPoints', {'Points': gi.outputs[0], 'Instance': ci.outputs[0], 'Pick Instance': True, 'Instance Index': at('ipick', 'INT'), 'Scale': at('iscl', 'FLOAT_VECTOR')})
    e = g('FunctionNodeEulerToRotation', {0: at('irot', 'FLOAT_VECTOR')}); g.set(ip, 'Rotation', e.outputs[0]); g.l.new(ip.outputs[0], go.inputs[0])
    md = o.modifiers.new('gn', 'NODES'); md.node_group = t; return o

# ---------------------------------------------------------------- numpy noise / terrain
_P = np.random.default_rng(3).permutation(4096).astype(np.int32); _G = np.random.default_rng(4).uniform(0, 2 * np.pi, 4096); _GX, _GY = np.cos(_G).astype(np.float32), np.sin(_G).astype(np.float32)
def pn(x, y, seed=0):
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); fx, fy = (x - xi).astype(np.float32), (y - yi).astype(np.float32)
    u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    def g(i, j): h = _P[(_P[(xi + i + seed * 17) & 4095] + yi + j) & 4095]; return _GX[h] * (fx - i) + _GY[h] * (fy - j)
    a, b = g(0, 0), g(0, 1); a = a + u * (g(1, 0) - a); b = b + u * (g(1, 1) - b); return (a + v * (b - a)) * 1.5
def fbm(x, y, f=1., o=6, g=.5, l=2.03, seed=0, ridge=False):
    s, a, n = 0, 1., 0
    for i in range(o):
        v = pn(x * f + i * 31.7, y * f - i * 17.3, seed + i); v = (1 - np.abs(v) * 2) if ridge else v; s = s + a * v; n += a; a *= g; f *= l
    return s / n
def sst(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
PREV = 'preview' in sys.argv or 'draft' in sys.argv      # previews use a coarser terrain
from concurrent.futures import ThreadPoolExecutor
def par(fn, *arr, n=4):           # numpy releases the GIL: evaluate height fields on all cores
    parts = list(zip(*[np.array_split(a, n * 3) for a in arr]))
    with ThreadPoolExecutor(n) as ex: R = list(ex.map(lambda p: fn(*p), parts))
    return tuple(np.concatenate([r[i] for r in R]) for i in range(len(R[0]))) if isinstance(R[0], tuple) else np.concatenate(R)
def polar_grid(hf, mat, name='ground', r0=.25, r1=6000., nr=1150, ang=(-115, 115), na=2300, shade=None, cut=None, focus=()):
    """view-adaptive terrain: constant angular resolution around the viewer. shade(x,y,z,nz)->{attr: array}; cut(x,y)->bool removes faces"""
    if PREV: nr, na = int(nr * .6), int(na * .6)
    lr = np.linspace(0, math.log(r1 / r0), 4000); wd = np.ones_like(lr)                   # focus=((ra, rb, k),..): k x denser rings between ra and rb
    for ra, rb, k in focus: wd += (k - 1) * sst(math.log(ra / r0) - .25, math.log(ra / r0), lr) * (1 - sst(math.log(rb / r0), math.log(rb / r0) + .25, lr))
    cw = np.cumsum(wd); cw = (cw - cw[0]) / (cw[-1] - cw[0]); r = (r0 * np.exp(np.interp(np.linspace(0, 1, nr), cw, lr))).astype(np.float32); a = np.radians(np.linspace(ang[0], ang[1], na)).astype(np.float32); R, A = np.meshgrid(r, a, indexing='ij')
    x, y = -R * np.sin(A), R * np.cos(A); z = par(hf, x, y).astype(np.float32); V = np.stack([x, y, z], -1)
    d0, d1 = np.gradient(V, axis=0), np.gradient(V, axis=1); nn = np.cross(d1, d0); nz = np.abs(nn[..., 2]) / (np.linalg.norm(nn, axis=-1) + 1e-9)
    i = (np.arange(nr - 1)[:, None] * na + np.arange(na - 1)[None]); 
    if cut is not None: c = par(cut, x, y); k = ~(c[:-1, :-1] | c[1:, :-1] | c[:-1, 1:] | c[1:, 1:]); i = i[k]
    i = i.ravel(); F = np.stack([i, i + na, i + na + 1, i + 1], 1)[:, ::-1]; at = {}
    if shade: 
        ks = list(shade(x[:2], y[:2], z[:2], nz[:2])); vals = par(lambda *p: tuple(shade(*p)[k] for k in ks), x, y, z, nz); at = {k: v.ravel() for k, v in zip(ks, vals)}
    o = mesh(name, V.reshape(-1, 3), F, mat, attrs=at); link(o)
    if np.mean([p.normal.z for p in o.data.polygons[:50]]) < 0: o.data.flip_normals()
    return o
class DEM:                        # real topography, bicubic (Catmull-Rom) sampled, metres, +y = north rotated by 'head' degrees (viewer looks along heading)
    def __init__(s, name, head=0., at=(0, 0)):
        d = np.load(f'{AS}/dem/{name}.npz'); s.z = np.maximum(d['z'], -30).astype(np.float32); s.res = float(d['res']); s.h = math.radians(head); s.at = at
    def __call__(s, x, y):
        c, n = math.cos(s.h), math.sin(s.h); e, no = x * c + y * n + s.at[0], -x * n + y * c + s.at[1]; H, W = s.z.shape
        px = np.clip(W / 2 + e / s.res, 2, W - 4); py = np.clip(H / 2 - no / s.res, 2, H - 4); ix, iy = np.floor(px).astype(int), np.floor(py).astype(int); fx, fy = px - ix, py - iy; o = 0
        w = lambda t: (.5 * (-t ** 3 + 2 * t * t - t), .5 * (3 * t ** 3 - 5 * t * t + 2), .5 * (-3 * t ** 3 + 4 * t * t + t), .5 * (t ** 3 - t * t))
        for j, wy in enumerate(w(fy)):
            for i, wx in enumerate(w(fx)): o = o + s.z[iy + j - 1, ix + i - 1] * wx * wy
        return o
def snow_cap(mat, zmin=.55, zmax=.8, color=(.86, .9, .95), amount=1., scale=3.):
    """layer snow (or salt/dust) on up-facing surfaces of an existing material"""
    g = N(mat.node_tree); out = next(n for n in g.n if n.type == 'OUTPUT_MATERIAL' and n.is_active_output); src = out.inputs['Surface'].links[0].from_socket
    geo = g('ShaderNodeNewGeometry'); nz = g('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2]
    f = g.m('ADD', nz, g.m('MULTIPLY', g.m('SUBTRACT', g.noise(geo.outputs['Position'], scale, 6, .65), .5), .55)); f = g.ramp(f, [(zmin, 0), (zmax, amount)])
    b = g('ShaderNodeBsdfPrincipled', {'Base Color': col(color), 'Roughness': .6, 'Subsurface Weight': .25, 'Subsurface Radius': (.03, .05, .08), 'Normal': bump(g, g.noise(geo.outputs['Position'], 30, 6), .3, .02)})
    g.l.new(g('ShaderNodeMixShader', {0: f, 1: src, 2: b}).outputs[0], out.inputs['Surface'])

# ---------------------------------------------------------------- light
def skyrot(U, az): return 90 - U - az      # rotate a dome whose sun sits at image azimuth U (deg) so it lands at scene azimuth az
def sky(hdr, strength=1., rot=0., tint=None, sat=1., gamma=1., horizon=None, clamp=None):
    """photographed sky dome. horizon=(color, height, amount) lays a haze band near the horizon."""
    w = bpy.data.worlds.new('sky'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); g = N(w.node_tree)
    tc = g('ShaderNodeTexCoord').outputs['Generated']; mp = g('ShaderNodeMapping', {'Vector': tc, 'Rotation': (0, 0, math.radians(rot))}).outputs[0]
    e = g('ShaderNodeTexEnvironment', {'Vector': mp}); e.image = img(f'{AS}/hdri/{hdr}.hdr'); c = e.outputs[0]
    if clamp: v = g('ShaderNodeVectorMath', {0: c, 1: (clamp,) * 3}, operation='MINIMUM'); c = v.outputs[0]      # photographed sun removed; a sun lamp takes over
    if gamma != 1: c = g('ShaderNodeGamma', {0: c, 1: gamma}).outputs[0]
    if sat != 1: c = g('ShaderNodeHueSaturation', {'Saturation': sat, 'Color': c}).outputs[0]
    if tint: c = g.mix(1., c, tint, 'MULTIPLY')
    if horizon:
        z = g('ShaderNodeSeparateXYZ', {0: tc}).outputs[2]; f = g.m('MULTIPLY', g.m('EXPONENT', g.m('MULTIPLY', g.m('ABSOLUTE', z), -1 / horizon[1])), horizon[2]); c = g.mix(f, c, horizon[0])
    b = g('ShaderNodeBackground', {'Color': c, 'Strength': strength}); g('ShaderNodeOutputWorld', {'Surface': b}); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 2048; return w
def sun(az, el, strength, color=(1, .95, .88), ang=.53):
    """az: degrees left of +Y (same convention as yaw)"""
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = strength; l.color = color; l.angle = math.radians(ang); o = bpy.data.objects.new('sun', l); link(o)
    o.rotation_euler = (math.radians(90 - el), 0, math.radians(az + 180)); return o

# ---------------------------------------------------------------- plates
def add_aov(m, name, val):
    g = N(m.node_tree); a = g.n.new('ShaderNodeOutputAOV'); a.aov_name = name; g.set(a, 'Value', val)
def tag_sway(mats, ref=1.):
    """AOV 'sway': how freely the thing at this pixel moves in the wind (metres at unit wind)"""
    for m in mats:
        if any(n.type == 'OUTPUT_AOV' and n.aov_name == 'sway' for n in m.node_tree.nodes): continue
        add_aov(m, 'sway', ref)
def clip_under(zw):
    """mirror plates: everything below the water plane, and every back face, is invisible to camera rays while the 'mirror' switch is on"""
    sw = []
    for m in bpy.data.materials:
        if not m.use_nodes or m.users == 0: continue
        g = N(m.node_tree); out = next((n for n in g.n if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not out or not out.inputs['Surface'].links: continue
        src = out.inputs['Surface'].links[0].from_socket; v = g('ShaderNodeValue'); v.outputs[0].default_value = 0; sw.append(v.outputs[0])
        z = g('ShaderNodeSeparateXYZ', {0: g('ShaderNodeNewGeometry').outputs['Position']}).outputs[2]; cr = g('ShaderNodeLightPath').outputs['Is Camera Ray']
        f = g.m('MULTIPLY', g.m('MULTIPLY', g.m('LESS_THAN', z, zw + .035), cr), v.outputs[0]); g.l.new(g('ShaderNodeMixShader', {0: f, 1: src, 2: g('ShaderNodeBsdfTransparent')}).outputs[0], out.inputs['Surface'])
    return sw
def setcam(co, pos, R, fov, mirror=None):
    from mathutils import Matrix
    if mirror is not None: pos = np.array([pos[0], pos[1], 2 * mirror - pos[2]]); M = np.diag([1, 1, -1.]); R = np.stack([M @ R[:, 0], -(M @ R[:, 1]), M @ R[:, 2]], 1)
    m = np.eye(4); m[:3, :3] = R; m[:3, 3] = pos; co.matrix_world = Matrix(m.tolist()); co.data.sensor_width = 36; co.data.lens = 18 / math.tan(fov / 2); co.data.clip_start = .05; co.data.clip_end = 60000
def camera():
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); link(o); bpy.context.scene.camera = o; return o
def passes():
    vl = bpy.context.view_layer; vl.use_pass_z = True; vl.use_pass_mist = False
    if not any(a.name == 'sway' for a in vl.aovs): a = vl.aovs.add(); a.name = 'sway'; a.type = 'VALUE'
    S = bpy.context.scene; f = S.render.image_settings; f.file_format = 'OPEN_EXR_MULTILAYER'; f.color_depth = '16'; f.exr_codec = 'ZIP'
def render_to(path):
    S = bpy.context.scene; S.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print(f'PLATE {os.path.basename(path)} {time.time()-t:.1f}s', flush=True)
def dome(path, pos, w=1024, spp=48):
    """equirect light probe at the viewer: lights the watch and gloves with the actual surroundings"""
    S = bpy.context.scene; co = bpy.data.objects.new('dome', bpy.data.cameras.new('dome')); link(co); co.data.type = 'PANO'; co.data.panorama_type = 'EQUIRECTANGULAR'
    co.location = pos; co.rotation_euler = (math.pi / 2, 0, 0); old = S.camera, S.render.resolution_x, S.render.resolution_y, S.cycles.samples
    S.camera = co; S.render.resolution_x, S.render.resolution_y, S.cycles.samples = w, w // 2, spp; render_to(path); S.camera, S.render.resolution_x, S.render.resolution_y, S.cycles.samples = old
def run(scene, build, water=None):
    """CLI:  -- preview u1,u2.. [w spp] | stats | plates [i/n] | dome"""
    a = sys.argv[sys.argv.index('--') + 1:]; t = time.time(); S = build(); co = camera(); passes(); out = f'{SP}/renders/{scene}'; os.makedirs(out, exist_ok=True); print(f'BUILD {time.time()-t:.1f}s', flush=True)
    sw = clip_under(water) if water is not None else []
    if a[0] == 'preview':
        w = int(a[2]) if len(a) > 2 else 960; S.cycles.samples = int(a[3]) if len(a) > 3 else 24; S.render.resolution_x, S.render.resolution_y = w, w * 9 // 16
        for u in a[1].split(','):
            mir = water if u.startswith('m') else None; u = float(u.strip('m')); [setattr(s, 'default_value', float(mir is not None)) for s in sw]
            setcam(co, *TL.cam(scene, u), mirror=mir); render_to(f'{SP}/tests/{scene}_{"m" if mir is not None else ""}{u:.1f}.exr')
    elif a[0] == 'draft':                                                                       # draft i:j -> low-res plates for look-dev
        T = TL.plate_times(scene); out += '_draft'; os.makedirs(out, exist_ok=True); json.dump(T, open(f'{out}/times.json', 'w')); i, j = map(int, a[1].split(':')); S.cycles.samples = 10; S.render.resolution_x, S.render.resolution_y = 800, 450
        for k in range(i, min(j, len(T))):
            for mir in ([None, water] if water is not None else [None]): [setattr(s, 'default_value', float(mir is not None)) for s in sw]; S.render.resolution_percentage = 60 if mir is not None else 100; setcam(co, *TL.plate_cam(scene, T[k]), mirror=mir); render_to(f'{out}/{"m" if mir is not None else "p"}{k:03d}.exr')
    elif a[0] == 'dome': dome(f'{out}/dome.exr', TL.cam(scene, TL.CAM[scene]['watch'][1])[0])
    else:
        T = TL.plate_times(scene); json.dump(T, open(f'{out}/times.json', 'w')); i, n = map(int, (a[1] if len(a) > 1 else '0/1').split('/'))
        if not os.path.exists(f'{out}/dome.exr'): dome(f'{out}/dome.exr', TL.cam(scene, TL.CAM[scene]['watch'][1])[0])
        base = S.cycles.samples, TL.PW, TL.PH
        for k, u in enumerate(T):
            if k % n != i: continue
            for mir in ([None, water] if water is not None else [None]):
                p = f'{out}/{"m" if mir is not None else "p"}{k:03d}.exr'
                if os.path.exists(p): continue
                [setattr(s, 'default_value', float(mir is not None)) for s in sw]; q = .5 if mir is not None else 1
                S.cycles.samples, S.render.resolution_x, S.render.resolution_y = max(8, int(base[0] * (.6 if mir is not None else 1) * (.4 if u > TL.CAM[scene]['watch'][0] + 1.8 and not (scene == 'iceland' and u < 29.5) else 1))), int(base[1] * q), int(base[2] * q)      # fewer samples once defocused behind the watch
                setcam(co, *TL.plate_cam(scene, u), mirror=mir); render_to(p)
