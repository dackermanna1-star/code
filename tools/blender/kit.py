"""Small modelling kit: everything is metres, Z up, X east, Y north."""
import bpy, bmesh, math, os, numpy as np
from mathutils import Vector, Matrix, noise
PH = os.environ.get('PH_DIR', 'ph'); PHT = os.environ.get('PHT_DIR', 'pht')
MATS = {}
def coll(): return bpy.context.scene.collection
def mat(name, color=(.8, .8, .8), rough=.6, metal=0., tex=None, size=1., tint=None, nor=1., emit=None, alpha=None, bump_only=False, spec=None):
    """Named PBR material. `tex` is a Poly Haven texture id; `size` its real-world width in metres."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if spec is not None: b.inputs['Specular IOR Level'].default_value = spec
    m['uvsize'] = size
    if tex:
        def img(sfx, nc):
            p = os.path.abspath(os.path.join(PHT, f'{tex}_{sfx}.jpg'))
            if not os.path.exists(p): return None
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p, check_existing=True)
            if nc: t.image.colorspace_settings.name = 'Non-Color'
            return t
        if not bump_only:
            d = img('diff', False)
            if d:
                if tint:   # glTF wants image*factor, which is exactly a multiply mix
                    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
                    nt.links.new(d.outputs['Color'], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
                else: nt.links.new(d.outputs['Color'], b.inputs['Base Color'])
        n = img('nor', True)
        if n:
            nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = nor
            nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
    if alpha is not None: b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
    MATS[name] = m; return m

def finish(bm, name, m, bake='B', smooth=False, box=True, loc=(0, 0, 0), rot=(0, 0, 0), auto=None):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); coll().objects.link(o)
    o.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
    me.materials.append(m); o['bake'] = bake
    if box: box_uv(o, m.get('uvsize', 1.))
    if smooth:
        for p in me.polygons: p.use_smooth = True
        if auto: me.set_sharp_from_angle(angle=math.radians(auto))
    return o
def box_uv(o, size):
    me = o.data; uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = ((c.y, c.z), (c.x, c.z), (c.x, c.y))[a]; uv.data[li].uv = (u / size, v / size)
def box(name, dims, loc, m, bevel=0.004, seg=2, bake='B', rot=(0, 0, 0), skip=()):
    """Box centred on x,y with its base at z. skip: faces never seen ('-z','+y',...)."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=dims, verts=bm.verts); bmesh.ops.translate(bm, vec=(0, 0, dims[2] / 2), verts=bm.verts)
    if skip:
        kill = [f for f in bm.faces if any(f.normal['xyz'.index(s[1])] * (1 if s[0] == '+' else -1) > .9 for s in skip)]
        bmesh.ops.delete(bm, geom=kill, context='FACES')
    if bevel: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2], offset=min(bevel, min(dims) * .45), segments=seg, affect='EDGES', profile=.7)
    return finish(bm, name, m, bake, smooth=bool(bevel), loc=loc, rot=rot, auto=40)
def cushion(name, dims, loc, m, r=.06, bulge=.02, rot=(0, 0, 0), n=12, wob=.006, seed=0, bake='B'):
    """Soft rounded box."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n, use_grid_fill=True)
    h = Vector(dims) / 2
    for v in bm.verts:
        c = v.co.copy(); q = Vector([c[i] * h[i] for i in range(3)]); core = Vector([max(-(h[i] - r), min(h[i] - r, q[i])) for i in range(3)]); d = q - core
        p = core + (d.normalized() * r if d.length > 1e-6 else d)
        f = 1.
        for i in range(3):
            j, k = [x for x in range(3) if x != i]
            if abs(c[i]) > .99: p[i] += math.copysign(bulge * (1 - c[j] ** 2) * (1 - c[k] ** 2) * (1.6 if i == 2 else 1), c[i])
        p += Vector([noise.noise(p * 7 + Vector((seed * 9.1, i * 3.3, 0))) for i in range(3)]) * wob
        v.co = p + Vector((0, 0, h.z))
    return finish(bm, name, m, bake, smooth=True, loc=loc, rot=rot)
def lathe(name, prof, loc, m, n=32, bake='B', closed=False, sx=1.):
    """Revolve [(r,z),...]."""
    bm = bmesh.new(); rings = []
    for r, z in prof: rings.append([bm.verts.new((max(r, 1e-5) * math.cos(a) * sx, max(r, 1e-5) * math.sin(a), z)) for a in [2 * math.pi * i / n for i in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, m, bake, smooth=True, loc=loc, auto=50)
def cyl(name, r, h, loc, m, n=24, bake='B', rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r, depth=h); bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    return finish(bm, name, m, bake, smooth=True, loc=loc, rot=rot, auto=50)
def tube(name, pts, r, m, n=10, bake='B'):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; s = cu.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(pts))
    for p, c in zip(s.points, pts): p.co = (*c, 1)
    cu.bevel_depth = r; cu.bevel_resolution = max(1, n // 4); cu.resolution_u = 8; t = bpy.data.objects.new(name, cu); coll().objects.link(t)
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(t); o = bpy.data.objects.new(name, me); coll().objects.link(o)
    me.materials.clear(); me.materials.append(m); o['bake'] = bake
    for p in me.polygons: p.use_smooth = True
    box_uv(o, m.get('uvsize', 1.)); return o
def plane_wall(name, a, b, z0, z1, m, holes=(), depth=.12, jamb=None, bake='A'):
    """Single-sided wall from a to b (visible from the left of a->b), with rectangular holes (s0,s1,z0,z1) and jambs."""
    a, b = Vector((*a, 0)), Vector((*b, 0)); L = (b - a).length; d = (b - a) / L; nrm = Vector((-d.y, d.x, 0)); bm = bmesh.new()
    S = sorted({0, L, *[h[0] for h in holes], *[h[1] for h in holes]}); Z = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    P = lambda s, z, o=0: a + d * s + Vector((0, 0, z)) - nrm * o
    for s, t in zip(S, S[1:]):
        for u, w in zip(Z, Z[1:]):
            if any(h[0] <= (s + t) / 2 <= h[1] and h[2] <= (u + w) / 2 <= h[3] for h in holes): continue
            bm.faces.new([bm.verts.new(P(*q)) for q in ((t, u), (t, w), (s, w), (s, u))])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bm.normal_update()
    for f in bm.faces:
        if f.normal.dot(nrm) < 0: f.normal_flip()
    o = finish(bm, name, m, bake)
    for i, h in enumerate(holes):
        bm = bmesh.new(); c = [(h[0], h[2]), (h[1], h[2]), (h[1], h[3]), (h[0], h[3])]; cen = P((h[0] + h[1]) / 2, (h[2] + h[3]) / 2, depth / 2)
        for p, q in zip(c, c[1:] + c[:1]):
            if p[1] == q[1] == z0 and h[2] <= z0 + 1e-6: continue
            bm.faces.new([bm.verts.new(P(*p)), bm.verts.new(P(*q)), bm.verts.new(P(*q, depth)), bm.verts.new(P(*p, depth))])
        bm.normal_update()
        for f in bm.faces:
            if f.normal.dot(cen - f.calc_center_median()) < 0: f.normal_flip()
        finish(bm, f'{name}_jamb{i}', jamb or m, bake)
    return o
def quad(name, pts, m, bake='A', uv=None):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new(p) for p in pts]); o = finish(bm, name, m, bake)
    if uv:
        for li, c in zip(o.data.polygons[0].loop_indices, uv): o.data.uv_layers['UVMap'].data[li].uv = c
    return o
def ph(name, loc, rot=0., scale=1., bake='B', pick=None, drop=(), decimate=None, tag=None):
    """Place a Poly Haven model. pick: substring filter for multi-part models."""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{PH}/{name}/{name}.gltf')); new = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update(); out = []
    M = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(scale, 4) if not isinstance(rot, tuple) else Matrix.Translation(loc) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Scale(scale, 4)
    W = {o: o.matrix_world.copy() for o in new}
    for o in new: o.parent = None
    bpy.context.view_layer.update()
    for o in new:
        if o.type != 'MESH' or (pick and not any(p in o.name for p in ([pick] if isinstance(pick, str) else pick))) or any(d in o.name for d in drop): continue
        w = W[o]; o.data = o.data.copy(); o.data.transform(w)
        if pick and not isinstance(pick, (list, tuple)):
            xs = [v.co for v in o.data.vertices]; c = Vector(((min(v.x for v in xs) + max(v.x for v in xs)) / 2, (min(v.y for v in xs) + max(v.y for v in xs)) / 2, min(v.z for v in xs))); o.data.transform(Matrix.Translation(-c))
        o.matrix_basis = M; o['bake'] = bake; o['ph'] = 1; o.name = (tag or name) + ('_' + o.name if pick is None and len(new) > 1 else '')
        if decimate:
            r = decimate(o.name) if callable(decimate) else decimate
            if r < 1: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = r; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply({'object': o} if False else 'EXEC_DEFAULT', modifier='d')
        if len(o.data.uv_layers): o.data.uv_layers[0].name = 'UVMap'
        out.append(o)
    for o in new:
        if o not in out: bpy.data.objects.remove(o, do_unlink=True)
    for o in out:
        for s in o.material_slots:
            if s.material: k = s.material.name.split('.')[0]; MATS.setdefault('ph:' + k, s.material); s.material = MATS['ph:' + k]
    return out
def light(kind, loc, power, color, size=.05, rot=None, spot=None, key=False, sy=None, look=None):
    l = bpy.data.lights.new('L', kind); l.energy = power; l.color = color
    if kind == 'AREA': l.size = size; l.shape = 'RECTANGLE' if sy else 'SQUARE'; l.size_y = sy or size
    else: l.shadow_soft_size = size
    if spot: l.spot_size = math.radians(spot[0]); l.spot_blend = spot[1]
    o = bpy.data.objects.new('KEY' if key else 'LIGHT', l); coll().objects.link(o); o.location = loc
    if look: o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    elif rot: o.rotation_euler = rot
    o['key'] = key; return o
