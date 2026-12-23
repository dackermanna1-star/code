"""Shared Blender scene setup for previews and lightmap baking."""
import bpy, numpy as np, math
from geo import *
lin = srgb
def toB(P): return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
MIR = {'S': [(1, 1, 1), (1, 1, -1)], 'M': [(1, 1, 1), (1, 1, -1)], 'F': [(1, 1, 1), (-1, 1, 1), (1, 1, -1), (-1, 1, -1)], 'T': [], 'U': [(1, 1, 1)]}
def albedo(p):
    if p['layer'] >= DECAL: return None
    if p['layer'] >= SIGN: return (.16, .15, .13)
    a = ALB[p['mat']]; t = lin(p['col']); return tuple(min(.85, x * y) for x, y in zip(a, t))
def reset(samples=32, bounces=6, dev=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.max_bounces = bounces; c.diffuse_bounces = bounces; c.glossy_bounces = 2; c.transmission_bounces = 4; c.transparent_max_bounces = 8; c.use_light_tree = False; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 8; sc.render.threads_mode = 'FIXED'; sc.render.threads = 4
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (0, 0, 0, 1); bg.inputs[1].default_value = 0; return sc
def diffuse_mat(gloss=False):
    m = bpy.data.materials.new('dif'); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); L = m.node_tree.links; out = n.new('ShaderNodeOutputMaterial'); at = n.new('ShaderNodeAttribute'); at.attribute_name = 'alb'; d = n.new('ShaderNodeBsdfDiffuse'); L.new(at.outputs['Color'], d.inputs['Color'])
    if gloss: g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .3; mx = n.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .06; L.new(d.outputs[0], mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
    else: L.new(d.outputs[0], out.inputs[0])
    return m
def emit_mat(c, e, name):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); out = n.new('ShaderNodeOutputMaterial'); em = n.new('ShaderNodeEmission'); em.inputs[0].default_value = (*lin(c), 1); em.inputs[1].default_value = e; m.node_tree.links.new(em.outputs[0], out.inputs[0]); m.cycles.emission_sampling = 'FRONT'; return m
def mesh(name, parts, g, lm=True, attr=True):
    P = np.concatenate([p['P'] for p in parts]); cnt = [len(p['P']) for p in parts]; off = np.cumsum([0] + cnt[:-1]); I = np.concatenate([p['idx'] + o for p, o in zip(parts, off)]); t = I.reshape(-1, 3); a, b, c = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]; ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-12; I = t[ok].ravel()
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', toB(P).astype('f4').ravel()); nt = len(I) // 3; me.loops.add(nt * 3); me.loops.foreach_set('vertex_index', I.astype('i4')); me.polygons.add(nt); me.polygons.foreach_set('loop_start', np.arange(0, nt * 3, 3, dtype='i4'))
    if attr:
        A_ = me.attributes.new('alb', 'FLOAT_COLOR', 'POINT'); A_.data.foreach_set('color', np.repeat(np.array([[*albedo(p), 1] for p in parts], 'f4'), cnt, 0).ravel())
    if lm:
        uv = np.concatenate([g.lmuv(p)[0] for p in parts]); u = me.uv_layers.new(name='lm'); w = uv[I]; w[:, 1] = 1 - w[:, 1]; u.uv.foreach_set('vector', w.astype('f4').ravel())
    me.update(calc_edges=True); N = np.concatenate([p['N'] for p in parts]); me.normals_split_custom_set_from_vertices(toB(N).astype('f4')); return me
def place(me, name, mat, sc, scales, loc=(0, 0, 0)):
    out = []
    if mat is not None: me.materials.append(mat)
    for i, s in enumerate(scales): o = bpy.data.objects.new(f'{name}.{i}', me); o.scale = (s[0], s[2], s[1]); o.location = (loc[0], -loc[2], loc[1]); sc.collection.objects.link(o); out.append(o)
    return out
def emitters(g, parts, sc, scales, tag, k=1., loc=(0, 0, 0)):
    grp = {}
    for p in parts:
        if p['emi'] > 0: grp.setdefault((tuple(round(x, 2) for x in p['col']), round(p['emi'] * 2) / 2, p['aux']), []).append(p)
    obs = []
    for (c, e, fl), ps in grp.items(): me = mesh(f'{tag}e', ps, g, lm=False, attr=False); obs += [(o, fl) for o in place(me, f'{tag}e', emit_mat(c, max(e, .5) * k, 'e'), sc, scales, loc)]
    return obs
def camera(sc, pos, look, fov=70, res=(960, 540)):
    from mathutils import Vector
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); p = Vector((pos[0], -pos[2], pos[1])); t = Vector((look[0], -look[2], look[1])); o.location = p; o.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = res; c.clip_start = .02; return o
