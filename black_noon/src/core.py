"""Core helpers: paths, node-graph DSL, fog, renderer setup, mesh utilities."""
import bpy, os, math, numpy as np
WORK = os.environ.get('BN_WORK', '/tmp/claude-0/s/174764344655/scratchpad/work')
ASSETS = os.environ.get('BN_ASSETS', '/tmp/claude-0/s/174764344655/scratchpad/assets')
FPS = 24
os.makedirs(WORK, exist_ok=True)

# ---------------------------------------------------------------- node DSL
class S:
    """Wrapper round an output socket (or constant) with operator overloading."""
    def __init__(s, g, v): s.g, s.v = g, v
    def _m(s, op, *a, clamp=False): return s.g.math(op, s, *a, clamp=clamp)
    def __add__(s, o): return s._m('ADD', o)
    __radd__ = __add__
    def __mul__(s, o): return s._m('MULTIPLY', o)
    __rmul__ = __mul__
    def __sub__(s, o): return s._m('SUBTRACT', o)
    def __rsub__(s, o): return s.g.math('SUBTRACT', o, s)
    def __truediv__(s, o): return s._m('DIVIDE', o)
    def __rtruediv__(s, o): return s.g.math('DIVIDE', o, s)
    def __pow__(s, o): return s._m('POWER', o)
    def __lt__(s, o): return s._m('LESS_THAN', o)
    def __gt__(s, o): return s._m('GREATER_THAN', o)
    def __neg__(s): return s._m('MULTIPLY', -1.0)
    def floor(s): return s._m('FLOOR')
    def fract(s): return s._m('FRACT')
    def abs(s): return s._m('ABSOLUTE')
    def exp(s): return s._m('EXPONENT')
    def sin(s): return s._m('SINE')
    def sqrt(s): return s._m('SQRT')
    def min(s, o): return s._m('MINIMUM', o)
    def max(s, o): return s._m('MAXIMUM', o)
    def sat(s): return s._m('ADD', 0.0, clamp=True)
    def smooth(s, a, b, lo=0.0, hi=1.0):
        n = s.g.n('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        s.g.put(n.inputs[0], s); s.g.put(n.inputs[1], a); s.g.put(n.inputs[2], b)
        s.g.put(n.inputs[3], lo); s.g.put(n.inputs[4], hi); return S(s.g, n.outputs[0])

class G:
    """Node graph builder."""
    def __init__(g, tree, clear=True):
        g.t = tree
        if clear: tree.nodes.clear()
    def n(g, kind, **kw):
        n = g.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def put(g, sock, v):
        if isinstance(v, S): v = v.v
        if isinstance(v, bpy.types.NodeSocket): g.t.links.new(v, sock)
        else:
            if sock.type == 'RGBA' and hasattr(v, '__len__') and len(v) == 3: v = (*v, 1)
            sock.default_value = v
    def math(g, op, *a, clamp=False):
        n = g.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate(a): g.put(n.inputs[i], x)
        return S(g, n.outputs[0])
    def val(g, v, name=None):
        n = g.n('ShaderNodeValue'); n.outputs[0].default_value = v
        if name: n.name = n.label = name
        return S(g, n.outputs[0])
    def rgb(g, c, name=None):
        n = g.n('ShaderNodeRGB'); n.outputs[0].default_value = (*c, 1)
        if name: n.name = n.label = name
        return S(g, n.outputs[0])
    def geo(g, k='Position'): return S(g, g.n('ShaderNodeNewGeometry').outputs[k])
    def cam(g, k='View Distance'): return S(g, g.n('ShaderNodeCameraData').outputs[k])
    def obj(g, k='Random'): return S(g, g.n('ShaderNodeObjectInfo').outputs[k])
    def path(g, k='Is Camera Ray'): return S(g, g.n('ShaderNodeLightPath').outputs[k])
    def attr(g, name, out='Color', kind='GEOMETRY'):
        n = g.n('ShaderNodeAttribute'); n.attribute_name = name; n.attribute_type = kind; return S(g, n.outputs[out])
    def coord(g, k='Object'): return S(g, g.n('ShaderNodeTexCoord').outputs[k])
    def uv(g): return S(g, g.n('ShaderNodeUVMap').outputs[0])
    def sep(g, v):
        n = g.n('ShaderNodeSeparateXYZ'); g.put(n.inputs[0], v); return [S(g, o) for o in n.outputs]
    def xyz(g, x=0.0, y=0.0, z=0.0):
        n = g.n('ShaderNodeCombineXYZ')
        for i, a in enumerate((x, y, z)): g.put(n.inputs[i], a)
        return S(g, n.outputs[0])
    def vec(g, op, *a, out=0):
        n = g.n('ShaderNodeVectorMath', operation=op)
        for i, x in enumerate(a):
            s = n.inputs['Scale'] if (op == 'SCALE' and i == 1) else n.inputs[i]
            g.put(s, x)
        return S(g, n.outputs['Value'] if op in ('LENGTH', 'DISTANCE', 'DOT_PRODUCT') else n.outputs[0])
    def noise(g, v, scale=1.0, detail=2.0, rough=.5, dist=0.0, dim='3D', w=None, color=False):
        n = g.n('ShaderNodeTexNoise', noise_dimensions=dim)
        if v is not None: g.put(n.inputs['Vector'], v)
        for k, x in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)): g.put(n.inputs[k], x)
        if w is not None: g.put(n.inputs['W'], w)
        return S(g, n.outputs['Color' if color else 0])
    def voro(g, v, scale=1.0, feature='F1', out='Distance', rnd=1.0):
        n = g.n('ShaderNodeTexVoronoi', feature=feature)
        g.put(n.inputs['Vector'], v); g.put(n.inputs['Scale'], scale); g.put(n.inputs['Randomness'], rnd); return S(g, n.outputs[out])
    def white(g, v, color=False):
        n = g.n('ShaderNodeTexWhiteNoise', noise_dimensions='3D'); g.put(n.inputs['Vector'], v)
        return S(g, n.outputs['Color' if color else 'Value'])
    def ramp(g, f, stops, interp='LINEAR'):
        n = g.n('ShaderNodeValToRGB'); cr = n.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        g.put(n.inputs[0], f); return S(g, n.outputs[0])
    def mix(g, f, a, b, mode='MIX', clamp=True):
        n = g.n('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=clamp)
        s = {x.identifier: x for x in n.inputs}
        g.put(s['Factor_Float'], f); g.put(s['A_Color'], a); g.put(s['B_Color'], b)
        return S(g, [o for o in n.outputs if o.identifier == 'Result_Color'][0])
    def scale(g, c, f): return g.vec('SCALE', c, f)
    def img(g, path, vec=None, interp='Linear', ext='REPEAT', noncolor=False, out='Color'):
        n = g.n('ShaderNodeTexImage', interpolation=interp, extension=ext)
        n.image = path if isinstance(path, bpy.types.Image) else bpy.data.images.load(path, check_existing=True)
        if noncolor: n.image.colorspace_settings.name = 'Non-Color'
        if vec is not None: g.put(n.inputs[0], vec)
        return S(g, n.outputs[out])
    def bump(g, h, strength=.3, dist=.02):
        n = g.n('ShaderNodeBump'); g.put(n.inputs['Height'], h); g.put(n.inputs['Strength'], strength); g.put(n.inputs['Distance'], dist)
        return S(g, n.outputs[0])
    # shaders
    def bsdf(g, color=(.5, .5, .5), rough=.5, metal=0.0, spec=.5, normal=None, emit=None, estr=1.0, coat=0.0, alpha=None):
        n = g.n('ShaderNodeBsdfPrincipled')
        g.put(n.inputs['Base Color'], color); g.put(n.inputs['Roughness'], rough); g.put(n.inputs['Metallic'], metal)
        g.put(n.inputs['Specular IOR Level'], spec); g.put(n.inputs['Coat Weight'], coat)
        if normal is not None: g.put(n.inputs['Normal'], normal)
        if emit is not None: g.put(n.inputs['Emission Color'], emit); g.put(n.inputs['Emission Strength'], estr)
        if alpha is not None: g.put(n.inputs['Alpha'], alpha)
        return S(g, n.outputs[0])
    def emit(g, c, s=1.0):
        n = g.n('ShaderNodeEmission'); g.put(n.inputs[0], c); g.put(n.inputs[1], s); return S(g, n.outputs[0])
    def transp(g, c=(1, 1, 1)):
        n = g.n('ShaderNodeBsdfTransparent'); g.put(n.inputs[0], c); return S(g, n.outputs[0])
    def mixs(g, f, a, b):
        n = g.n('ShaderNodeMixShader'); g.put(n.inputs[0], f); g.put(n.inputs[1], a); g.put(n.inputs[2], b); return S(g, n.outputs[0])
    def adds(g, a, b):
        n = g.n('ShaderNodeAddShader'); g.put(n.inputs[0], a); g.put(n.inputs[1], b); return S(g, n.outputs[0])
    def out(g, s, kind='ShaderNodeOutputMaterial'):
        n = g.n(kind); g.put(n.inputs[0], s); return n

# ---------------------------------------------------------------- shared "globals" node group, animated per frame
GLOB = {'fog_density': .0009, 'fog_height': 160.0, 'fog_a': (.010, .019, .038), 'fog_b': (.085, .042, .026), 'glow_dir': (0, 1, 0), 'glow_pow': 3.0,
        'power_r': -1.0, 'power_c': (0, 0, 0), 'power': 1.0, 'far_r': 1e9, 'time': 0.0, 'dead': 0.0, 'shade_r': 0.0, 'shade_c': (0, 0, 0),
        'hand_a': 0.0, 'hand_on': 0.0, 'hand_c': (0, 0, 0), 'hand_w': 1.0}
def globals_group():
    ng = bpy.data.node_groups.get('GLOB')
    if ng: return ng
    ng = bpy.data.node_groups.new('GLOB', 'ShaderNodeTree'); g = G(ng); o = g.n('NodeGroupOutput')
    for k, v in GLOB.items():
        ng.interface.new_socket(k, in_out='OUTPUT', socket_type='NodeSocketVector' if isinstance(v, tuple) else 'NodeSocketFloat')
    for k, v in GLOB.items():
        if isinstance(v, tuple):
            n = g.n('ShaderNodeCombineXYZ'); n.name = k
            for i in range(3): n.inputs[i].default_value = v[i]
        else:
            n = g.n('ShaderNodeValue'); n.name = k; n.outputs[0].default_value = v
        ng.links.new(n.outputs[0], o.inputs[k])
    return ng
def set_glob(**kw):
    ng = globals_group()
    for k, v in kw.items():
        n = ng.nodes[k]
        if isinstance(GLOB[k], tuple):
            for i in range(3): n.inputs[i].default_value = float(v[i])
        else: n.outputs[0].default_value = float(v)
def glob(g):
    n = g.n('ShaderNodeGroup'); n.node_tree = globals_group(); return {o.name: S(g, o) for o in n.outputs}

def fog_group():
    ng = bpy.data.node_groups.get('FOG')
    if ng: return ng
    ng = bpy.data.node_groups.new('FOG', 'ShaderNodeTree')
    ng.interface.new_socket('Shader', in_out='INPUT', socket_type='NodeSocketShader')
    ng.interface.new_socket('Shader', in_out='OUTPUT', socket_type='NodeSocketShader')
    ng.interface.new_socket('Fac', in_out='OUTPUT', socket_type='NodeSocketFloat')
    g = G(ng); i = g.n('NodeGroupInput'); o = g.n('NodeGroupOutput'); q = glob(g)
    d = g.cam(); pos = g.geo(); z = g.sep(pos)[2]; inc = g.vec('SCALE', g.geo('Incoming'), -1.0)
    h = (-(z.max(0.0)) / q['fog_height']).exp()
    f = 1.0 - (-(d * q['fog_density'] * (h * .85 + .15))).exp()
    gl = (g.vec('DOT_PRODUCT', inc, q['glow_dir']).max(0.0)) ** q['glow_pow']
    col = g.mix(gl, q['fog_a'], q['fog_b'])
    f = f * g.path()                       # only camera rays see haze
    g.t.links.new(g.mixs(f, S(g, i.outputs[0]), g.emit(col)).v, o.inputs[0]); g.t.links.new(f.v, o.inputs[1])
    return ng
def fogged(g, sh):
    n = g.n('ShaderNodeGroup'); n.node_tree = fog_group(); g.put(n.inputs[0], sh); return S(g, n.outputs[0])

def material(name, fn, fog=True, cheap=None):
    """cheap: optional graph used for diffuse bounces only (Cycles skips the full branch)."""
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name)
    try: m.use_nodes = True
    except Exception: pass
    g = G(m.node_tree); s = fn(g); s = fogged(g, s) if fog else s
    if cheap: s = g.mixs(g.path('Is Diffuse Ray'), s, cheap(g))
    g.out(s)
    m.cycles.emission_sampling = 'NONE'
    return m

# ---------------------------------------------------------------- meshes
def new_mesh(name, verts, faces, mats=(), matidx=None, uvs=None, smooth=False):
    """faces: (n,k) int array or list of arrays with equal k groups."""
    me = bpy.data.meshes.new(name); verts = np.asarray(verts, np.float32)
    fl = faces if isinstance(faces, list) and len(faces) and isinstance(faces[0], np.ndarray) else [np.asarray(faces)]
    fl = [np.asarray(f, np.int32) for f in fl if len(f)]
    loops = np.concatenate([f.ravel() for f in fl]) if fl else np.zeros(0, np.int32)
    cnt = np.concatenate([np.full(len(f), f.shape[1], np.int32) for f in fl]) if fl else np.zeros(0, np.int32)
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops)
    me.polygons.add(len(cnt)); st = np.concatenate([[0], np.cumsum(cnt)[:-1]]) if len(cnt) else cnt
    me.polygons.foreach_set('loop_start', st.astype(np.int32))
    if matidx is not None: me.polygons.foreach_set('material_index', np.asarray(matidx, np.int32))
    if uvs is not None:
        l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', np.asarray(uvs, np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.full(len(cnt), smooth, bool))
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True); return me
def obj(name, data, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), coll=None, parent=None):
    o = bpy.data.objects.new(name, data); o.location = loc; o.rotation_euler = rot
    o.scale = (scale,) * 3 if np.isscalar(scale) else scale
    (coll or bpy.context.scene.collection).objects.link(o)
    if parent: o.parent = parent
    return o
def set_verts(me, v):
    me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); me.update()

class MB:
    """Accumulating mesh builder for hard-surface parts."""
    def __init__(s): s.v = []; s.f = {3: [], 4: []}; s.m = {3: [], 4: []}; s.uv = {3: [], 4: []}; s.nv = 0
    def add(s, v, f, mat=0, uv=None):
        v = np.asarray(v, float); f = np.asarray(f, int); k = f.shape[1]
        s.v.append(v); s.f[k].append(f + s.nv); s.m[k].append(np.full(len(f), mat)); s.nv += len(v)
        s.uv[k].append(np.asarray(uv, float).reshape(len(f), k, 2) if uv is not None else np.zeros((len(f), k, 2)))
    def box(s, c, d, mat=0, taper=1.0, rot=None, uvm=True):
        c = np.asarray(c, float); x, y, z = np.asarray(d, float) / 2
        v = np.array([[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x * taper, -y * taper, z], [x * taper, -y * taper, z], [x * taper, y * taper, z], [-x * taper, y * taper, z]])
        f = [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]
        uv = []
        off = 0.0
        for w in (2 * x, 2 * y, 2 * x, 2 * y): uv.append([[off, c[2] - z], [off + w, c[2] - z], [off + w, c[2] + z], [off, c[2] + z]]); off += w
        uv += [[[0, 0]] * 4] * 2
        if rot is not None: v = v @ np.asarray(rot).T
        s.add(v + c, f, mat, uv)
    def loft(s, rings, mat=0, cap=True, close=True):
        """rings: (n,k,3) stacked cross-sections."""
        r = np.asarray(rings, float); n, k = r.shape[:2]; f = []; uv = []
        m = k if close else k - 1
        for i in range(n - 1):
            for j in range(m):
                a, b = i * k + j, i * k + (j + 1) % k; f.append([a, b, b + k, a + k]); uv.append([[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]])
        s.add(r.reshape(-1, 3), f, mat, uv)
        if cap:
            for q, fl in ((r[0], True), (r[-1], False)):
                c = q.mean(0); t = [[j, (j + 1) % k, k] if not fl else [(j + 1) % k, j, k] for j in range(k)]
                s.add(np.vstack([q, c]), t, mat)
    def cyl(s, a, b, r0, r1=None, k=16, mat=0, cap=True):
        a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1
        d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [0, 0, 1.0]); u = u if np.linalg.norm(u) > 1e-3 else np.array([1.0, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
        t = np.arange(k) / k * 2 * np.pi; c = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w
        s.loft([a + c * r0, b + c * r1], mat, cap)
    def mesh(s, name, mats, smooth=False):
        F = []; M = []; U = []
        for k in (3, 4):
            if s.f[k]: F.append(np.concatenate(s.f[k])); M.append(np.concatenate(s.m[k])); U.append(np.concatenate(s.uv[k]).reshape(-1, 2))
        return new_mesh(name, np.concatenate(s.v), F, mats, np.concatenate(M), np.concatenate(U), smooth)
def bevel(me, w=.02, seg=1, angle=.6):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    e = [x for x in bm.edges if len(x.link_faces) == 2 and x.calc_face_angle(0) > angle]
    bmesh.ops.bevel(bm, geom=e, offset=w, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    bm.to_mesh(me); bm.free(); return me

# ---------------------------------------------------------------- scene / renderer
def reset(W=1152, H=480, spp=8, threads=0, motion_blur=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = False; c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'FAST'; c.denoising_quality = 'BALANCED'
    c.max_bounces = 3; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 1; c.volume_bounces = 0; c.transparent_max_bounces = 24
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3.0; c.sample_clamp_direct = 0.0; c.blur_glossy = 1.0
    c.use_light_tree = False; c.seed = 0
    s.render.use_persistent_data = True; s.render.film_transparent = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = W, H, 100
    s.render.use_motion_blur = motion_blur; s.render.fps = FPS
    s.view_settings.view_transform = 'Raw'
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.exr_codec = 'ZIP'; s.render.image_settings.color_mode = 'RGB'
    globals_group(); set_glob(**GLOB)
    cam = bpy.data.objects.new('CAM', bpy.data.cameras.new('CAM')); s.collection.objects.link(cam); s.camera = cam
    cam.data.sensor_width = 36; cam.data.clip_end = 60000; cam.data.clip_start = .02
    return s
def look_at(o, pos, tgt, roll=0.0):
    from mathutils import Vector, Quaternion
    d = Vector(tgt) - Vector(pos); q = d.to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), roll)
    o.location = pos; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q
def sun(energy, color, direction, angle=.02, name='SUN'):
    from mathutils import Vector
    l = bpy.data.lights.new(name, 'SUN'); l.energy = energy; l.color = color; l.angle = angle
    o = obj(name, l); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(direction).to_track_quat('-Z', 'Y'); return o
def point(loc, energy, color=(1, .6, .3), r=.5, name='PT'):
    l = bpy.data.lights.new(name, 'POINT'); l.energy = energy; l.color = color; l.shadow_soft_size = r; return obj(name, l, loc)
