"""Load raw/build/scene.pkl into Blender (Cycles CPU). Shared by preview.py and bake.py"""
import bpy, pickle, json, os, math, sys
import numpy as np
from mathutils import Matrix, Vector, Euler
from texlib import BUILD, OUT, ROOT
import mats
SWITCHED = dict(tube='C', tubef='F', tubein='I', tubeback='B', tuberest='R', tubecool='S', sodium='S', led='S', bulb='S')   # emitters that have a sampled light twin
class World:
    def __init__(w, textured=True, only=None):
        bpy.ops.wm.read_factory_settings(use_empty=True); w.s = bpy.context.scene; w.tx = textured; w.mats = {}; w.imgs = {}; w.D = pickle.load(open(f'{BUILD}/scene.pkl', 'rb')); w.lm = {}; w.lights = []; w.props = {}
        s = w.s; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.use_adaptive_sampling = False; c.max_bounces = 6; c.diffuse_bounces = 4; c.glossy_bounces = 3; c.transparent_max_bounces = 24; c.transmission_bounces = 4; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 0; c.use_light_tree = True; c.caustics_reflective = False; c.caustics_refractive = False; c.use_denoising = False
        W = bpy.data.worlds.new('w'); s.world = W; W.use_nodes = True; w.sky(1)
    def sky(w, k):
        """cloudy urban sky glow: warm near horizon"""
        t = w.s.world.node_tree; t.nodes.clear(); N, L = t.nodes, t.links; o = N.new('ShaderNodeOutputWorld'); b = N.new('ShaderNodeBackground'); g = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB'); L.new(g.outputs['Generated'], sp.inputs[0]); L.new(sp.outputs['Z'], r.inputs[0]); L.new(r.outputs[0], b.inputs[0]); L.new(b.outputs[0], o.inputs[0]); b.inputs[1].default_value = k
        e = r.color_ramp.elements; e[0].position = .0; e[0].color = (.0125, .0098, .0074, 1); e[1].position = 1; e[1].color = (.0032, .0036, .0048, 1); m = e.new(.18); m.color = (.0070, .0063, .0058, 1); m = e.new(.5); m.color = (.0042, .0044, .0052, 1)
    def img(w, p, nc=False):
        if p not in w.imgs: i = bpy.data.images.load(p); w.imgs[p] = i; i.colorspace_settings.name = 'Non-Color' if nc else 'sRGB'
        return w.imgs[p]
    def mat(w, name, d=None, key=None):
        key = key or name
        if key in w.mats: return w.mats[key]
        d = d or mats.M[name]; m = bpy.data.materials.new(key); w.mats[key] = m; m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; N.clear(); o = N.new('ShaderNodeOutputMaterial'); col = [min(1, c) for c in d['col']]
        if d.get('glass') or d.get('alpha') is True and d.get('blend'):
            b = N.new('ShaderNodeBsdfTransparent'); b.inputs[0].default_value = (.9, .92, .92, 1) if not d.get('dark') else (.05, .05, .06, 1)
            if d.get('blend'): b.inputs[0].default_value = (1, 1, 1, 1)
            elif w.tx: g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .02; f = N.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.45; mx = N.new('ShaderNodeMixShader'); L.new(f.outputs[0], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2]); b = mx
            L.new(b.outputs[0], o.inputs[0]); w.node_img(N); return m
        if w.tx: b = N.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = min(1, .55*d['r']); b.inputs['Metallic'].default_value = min(1, d.get('metal', 0)); C = b.inputs['Base Color']
        else: b = N.new('ShaderNodeBsdfDiffuse'); C = b.inputs['Color']
        kind = d.get('ground'); tex = d.get('tex'); ti = None; tile = d.get('tile', 1) if tex and not tex.startswith('p_') else 1
        if kind: ti = N.new('ShaderNodeTexImage'); ti.image = w.img(f'{BUILD}/ground_{kind}.png'); uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; L.new(uv.outputs[0], ti.inputs[0]); L.new(ti.outputs[0], C)
        elif tex and (w.tx or d.get('alpha') or tex in ('print', 'products')):
            p = next(q for q in (f'{OUT}/{tex}.webp', f'{OUT}/{tex}_d.webp', f'{OUT}/{tex}_d.jpg', f'{OUT}/{tex}_d.png') if os.path.exists(q)); ti = N.new('ShaderNodeTexImage'); ti.image = w.img(p); uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; L.new(uv.outputs[0], ti.inputs[0]); mu = N.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; L.new(ti.outputs[0], mu.inputs[6]); mu.inputs[7].default_value = (*d['col'], 1); L.new(mu.outputs[2], C)
        else: a = w.avg(tex) if tex else (1, 1, 1); C.default_value = (*[min(.95, x*y) for x, y in zip(d.get('avg') and [1, 1, 1] and [q*z for q, z in zip(d['col'], d['avg'])] or d['col'], a if not d.get('avg') else (1, 1, 1))], 1)
        out = b.outputs[0]
        if d.get('emis') and not (name in SWITCHED and not w.tx):
            e = N.new('ShaderNodeEmission'); k = d['emis']; ec = d.get('ecol') or (1, 1, 1); e.inputs[0].default_value = (*ec, 1); e.inputs[1].default_value = k; e.name = 'EM'
            if ti: q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'; q.blend_type = 'MULTIPLY'; q.inputs[0].default_value = 1; L.new(ti.outputs[0], q.inputs[6]); q.inputs[7].default_value = (*ec, 1); L.new(q.outputs[2], e.inputs[0])
            if name in SWITCHED: lp = N.new('ShaderNodeLightPath'); mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.name = 'EMK'; mm.inputs[1].default_value = k; ad = N.new('ShaderNodeMath'); ad.operation = 'MAXIMUM'; L.new(lp.outputs['Is Camera Ray'], ad.inputs[0]); L.new(lp.outputs['Is Glossy Ray'], ad.inputs[1]); L.new(ad.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], e.inputs[1])
            a = N.new('ShaderNodeAddShader'); L.new(b.outputs[0], a.inputs[0]); L.new(e.outputs[0], a.inputs[1]); out = a.outputs[0]; m['grp'] = d.get('grp', 'S'); m['emis'] = k
        if d.get('alpha') and ti:
            tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); st = N.new('ShaderNodeMath'); st.operation = 'GREATER_THAN'; st.inputs[1].default_value = .4; L.new(ti.outputs[1], st.inputs[0]); L.new(st.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(out, mx.inputs[2]); out = mx.outputs[0]
        L.new(out, o.inputs[0]); w.node_img(N); return m
    def node_img(w, N): t = N.new('ShaderNodeTexImage'); t.name = 'BAKE'; u = N.new('ShaderNodeUVMap'); u.uv_map = 'LM'; N.id_data.links.new(u.outputs[0], t.inputs[0]); N.active = t
    _avg = {}
    def avg(w, tex):
        if tex not in w._avg:
            from PIL import Image; p = next((q for q in (f'{OUT}/{tex}_d.jpg', f'{OUT}/{tex}.webp', f'{OUT}/{tex}_d.webp') if os.path.exists(q)), None); a = np.asarray(Image.open(p).convert('RGB').resize((32, 32)), np.float32)/255; w._avg[tex] = (np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4)).mean((0, 1)).tolist()
        return w._avg[tex]
    def mesh(w, name, P, N_, U, T, ms, mi=None, uv1=None):
        me = bpy.data.meshes.new(name); n = len(T); me.vertices.add(len(P)); me.vertices.foreach_set('co', np.asarray(P, np.float32).ravel()); me.loops.add(n*3); me.loops.foreach_set('vertex_index', np.asarray(T, np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n*3, 3, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(n, bool)); [me.materials.append(x) for x in ms]
        if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
        t = np.asarray(T).ravel(); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.asarray(U, np.float32)[t].ravel())
        if uv1 is not None: u = me.uv_layers.new(name='LM'); u.data.foreach_set('uv', np.asarray(uv1, np.float32)[t].ravel())
        me.update(); 
        if N_ is not None: me.normals_split_custom_set(np.asarray(N_, np.float32)[t])
        return me
    def obj(w, name, me, M=None): o = bpy.data.objects.new(name, me); w.s.collection.objects.link(o); o.matrix_world = Matrix(M) if M is not None else o.matrix_world; return o
    def load(w, zones=None, items=True, dyn=lambda n, d: True, inst=lambda i: True, prop=lambda p: True):
        by, dy = {}, {}
        for k, d, u1 in w.D['bufs']:
            if k[0] == 'dyn': dy.setdefault(k[1], []).append((k[2], d))
            elif zones is None or k[0] in zones: by.setdefault(k[1] or 'none:'+k[0], []).append((k[2], d, u1))
        def join(name, L_, off=None):
            n0 = 0; P, N_, U, T, mi, ms, U1 = [], [], [], [], [], [], []
            for m, d, *u in L_: P.append(d['P']); N_.append(d['N']); U.append(d['U']); T.append(d['T']+n0); mi.append(np.full(len(d['T']), len(ms))); ms.append(w.mat(m)); U1.append(u[0] if u and u[0] is not None else np.zeros((len(d['P']), 2))); n0 += len(d['P'])
            return w.mesh(name, np.concatenate(P), np.concatenate(N_), np.concatenate(U), np.concatenate(T), ms, np.concatenate(mi), np.concatenate(U1))
        for k, L_ in by.items():
            o = w.obj('lm_'+k, join(k, L_))
            if not k.startswith('none'): w.lm[k] = o
        lib = {}
        for n, L_ in dy.items():
            if n.startswith('lib_'): lib[n[4:]] = join(n, L_); continue
            d = w.D['dyn'][n]
            if dyn(n, d): w.obj(n, join(n, L_), Matrix.Translation(Vector(d['pivot'])))
        if items:
            for i, it in enumerate(w.D['items']): w.obj(f'item{i}', lib[it['n']], Matrix.Translation(Vector(it['p']))@Euler([math.radians(x) for x in it['r']], 'XYZ').to_matrix().to_4x4())
        for i in w.D['inst']:
            if zones is not None and i['zone'] not in zones or not inst(i): continue
            for me, piv in w.prop(i['prop']):
                M = np.eye(4); M[:3, :3] = np.asarray(i['M'])*i['scale']; M[:3, 3] = i['pos']; M = Matrix(M.tolist()); w.obj(i['prop'], me, M@Matrix.Translation(Vector(piv)) if piv else M)
        for l in w.D['lights']: w.light(l)
    def prop(w, p):
        if p not in w.props:
            J = json.load(open(f'{BUILD}/props/{p}.json')); Z = np.load(f'{BUILD}/props/{p}.npz'); w.props[p] = [(w.mesh(p+str(i), Z[f'P{i}'], Z[f'N{i}'], Z[f'U{i}'], Z[f'T{i}'], [w.mat(p, q['mat'], key=(q['mat']['tex'] or p+str(i)))]), q.get('piv')) for i, q in enumerate(J['parts']) if len(Z[f'T{i}'])]
        return w.props[p]
    def light(w, l):
        k = l['kind']; d = bpy.data.lights.new(l['grp'], {'AREA': 'AREA', 'POINT': 'POINT', 'SPOT': 'SPOT'}[k]); d.energy = l['power']; d.color = l['color']; o = w.obj('L_'+l['grp'], d); o.location = l['pos']
        if k == 'AREA': d.shape = 'RECTANGLE'; d.size, d.size_y = l['size']
        else: d.shadow_soft_size = l['size'][0]
        if k == 'SPOT': d.spot_size = math.radians(l['spot'] or 120); d.spot_blend = .8
        v = Vector(l['dir']).normalized(); up = 'Y'
        z = -v; x = Vector((1, 0, 0)) if l.get('axis') != 'z' else Vector((0, 0, 1)); 
        if abs(x.dot(z)) > .95: x = Vector((0, 1, 0))
        y = z.cross(x).normalized(); x = y.cross(z).normalized(); o.rotation_euler = Matrix((x, y, z)).transposed().to_euler(); o.visible_camera = False; o.visible_glossy = False; w.lights.append((l['grp'], o))
    def only(w, groups, sky=None):
        for g, o in w.lights: o.hide_render = g not in groups
        for m in w.mats.values():
            if 'grp' in m:
                on = m['grp'] in groups; e = m.node_tree.nodes['EM']; k = m.node_tree.nodes.get('EMK'); (k.inputs[1] if k else e.inputs[1]).default_value = m['emis'] if on else 0
        w.sky(1 if (sky if sky is not None else 'S' in groups) else 0)
