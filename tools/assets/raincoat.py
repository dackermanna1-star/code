"""Builds a hooded raincoat around an MPFB body: offset torso/arms + skirt helper + hood, fused with a voxel remesh, then skinned."""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, noise
from mathutils.kdtree import KDTree


def _capsule(P, a, b, ra, rb):
    a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(P - (a + t[..., None] * d), axis=-1) - (ra + (rb - ra) * t)


def _smin(a, b, k):
    t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - t) + a * t - k * t * (1 - t)


def _shell(name, B, body, co, ws, s, rc, hem, top):
    """Signed-distance coat: measured torso slices, tapered sleeves and a hood, blended with smooth-min and meshed with marching cubes."""
    from skimage.measure import marching_cubes
    pel, neck, head = B['pelvis'].head_local, B['neck_01'].head_local, B['head'].head_local
    pts = np.array([co[i] for i in body if ws[i].startswith(('spine', 'pelvis', 'thigh', 'clavicle')) and co[i][2] > pel.z - .1 * s])
    zs = np.linspace(pel.z - .08 * s, neck.z - .06 * s, 14); A = []; Bv = []; C = []
    for z in zs:
        q = pts[np.abs(pts[:, 2] - z) < .03 * s]; A.append(np.abs(q[:, 0]).max()); C.append((q[:, 1].max() + q[:, 1].min()) / 2); Bv.append((q[:, 1].max() - q[:, 1].min()) / 2)
    ease = .034 * s; fl = rc.get('flare', 1)
    A = np.minimum(np.array(A), np.interp(zs, [zs[0], zs[-1]], [.21 * s, .175 * s])) + ease; Bv = np.array(Bv) + ease * 1.05; C = np.array(C)
    A = np.convolve(np.pad(A, 1, 'edge'), [.25, .5, .25], 'valid'); Bv = np.convolve(np.pad(Bv, 1, 'edge'), [.25, .5, .25], 'valid')
    zlow = np.array([0.0]); A = np.concatenate([[A[0] + .075 * fl * s], A]); Bv = np.concatenate([[Bv[0] + .085 * fl * s], Bv]); C = np.concatenate([[C[0]], C]); Z = np.concatenate([zlow, zs])
    h = .0125 * s; lo = np.array([-.62 * s, -.42 * s, hem - .05]); hi = np.array([.62 * s, .34 * s, top + .12 * s]); n = np.ceil((hi - lo) / h).astype(int)
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1); x, y, z = g[..., 0], g[..., 1], g[..., 2]
    a = np.interp(z, Z, A); b = np.interp(z, Z, Bv); c = np.interp(z, Z, C)
    r = np.sqrt((x / a) ** 2 + ((y - c) / b) ** 2); d = (r - 1) * np.minimum(a, b)
    shl = B['upperarm_l'].head_local; ztop = shl.z + .035 * s - np.abs(x) * .16
    F = np.maximum(d, z - ztop)
    for sg in (1, -1):
        m = lambda v: (sg * abs(v.x), v.y, v.z)
        sh, el, wr = m(shl), m(B['lowerarm_l'].head_local), m(B['hand_l'].head_local)
        wr = tuple(np.array(wr) + (np.array(wr) - np.array(el)) * .25)
        F = _smin(F, _capsule(g, (sg * .05 * s, neck.y + .01, neck.z - .045 * s), sh, .068 * s, .080 * s), .05 * s)
        F = _smin(F, _capsule(g, sh, el, .080 * s, .070 * s), .035 * s); F = _smin(F, _capsule(g, el, wr, .070 * s, .064 * s), .03 * s)
    F = _smin(F, _capsule(g, (0, neck.y + .005, neck.z - .05 * s), (0, head.y + .012 * s, head.z + .03 * s), .098 * s, .092 * s), .05 * s)
    k = rc['hood']; mid = (head.z + top) / 2; hz = (top - head.z) / 2
    hr = np.array([.083, .108, 0]) * s * k * (1.12 if s < .85 else 1); hr[2] = hz * k * 1.03; hc = np.array([0, head.y - .008 * s, mid + .012 * s])
    q = (g - hc) / hr; q[..., 1] -= np.maximum(0, q[..., 2]) * .12
    rr = np.linalg.norm(q, axis=-1); F = _smin(F, (rr - 1) * hr.min(), .045 * s)
    v, f, _, _ = marching_cubes(F, 0.0, spacing=(h, h, h)); v = v + lo
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o, Vector(hc), hr


def build(name, spec, rig, co, _unused, base):
    rc = spec['raincoat']; B = rig.data.bones
    head = B['head'].head_local; top = max(co[v.index][2] for v in base.data.vertices if _w(base, v, 'head') > .5)
    neck = B['neck_01'].head_local; wrist = B['hand_l'].head_local; pelvis = B['pelvis'].head_local
    H = top; s = H / 1.8
    names = {g.index: g.name for g in base.vertex_groups}
    group = {}
    def ingroup(n):
        gi = next((i for i, x in names.items() if x == n), None)
        return {v.index for v in base.data.vertices if any(g.group == gi and g.weight > .5 for g in v.groups)} if gi is not None else set()
    body = ingroup('body')
    ws = [max(((names[g.group], g.weight) for g in v.groups if names[g.group] in B), key=lambda t: t[1], default=('', 0))[0] for v in base.data.vertices]
    torso = {i for i in body if ws[i].startswith(('spine', 'clavicle', 'upperarm', 'lowerarm', 'neck', 'pelvis')) and co[i][2] > pelvis.z - .04 * s}
    headv = {i for i in body if ws[i] in ('head', 'neck_01')}
    hem = rc['length'] * H
    o, hc, hr = _shell(name + '_u', B, body, co, ws, s, rc, hem, top)
    m = o.modifiers.new('sm', 'SMOOTH'); m.iterations = 3; m.factor = .5; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='sm')
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    # Vertical folds below the waist, creases elsewhere
    for v in bm.verts:
        p = v.co; a = math.atan2(p.x, -p.y + .02); low = max(0, min(1, (pelvis.z + .1 * s - p.z) / (pelvis.z * .8)))
        fold = math.sin(a * 9 + noise.noise(p * 3) * 2.5) * .016 * low + noise.noise(Vector((p.x * 9, p.y * 9, p.z * 5))) * .010 + noise.noise(p * 22) * .003
        v.co += v.normal * fold * s
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        e = (c.x / (hr[0] * .80)) ** 2 + ((c.z - hc.z + .012 * s) / (hr[2] * .80)) ** 2
        if e < 1 and c.y < hc.y - hr[1] * .30: kill.append(f); continue
        if c.z < hem: kill.append(f); continue
        for sg in (1, -1):
            ax = Vector((sg * wrist.x, wrist.y, wrist.z)); el = B['lowerarm_l'].head_local; dr = (ax - Vector((sg * el.x, el.y, el.z))).normalized()
            if (c - ax).dot(dr) > .004 * s and (c - ax).length < .2 * s: kill.append(f); break
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    # keep only the biggest shell (voxel remesh leaves an inner one when parts nest)
    bm.verts.ensure_lookup_table(); seen = set(); best = []
    for v in bm.verts:
        if v in seen: continue
        st = [v]; comp = []; seen.add(v)
        while st:
            q = st.pop(); comp.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen: seen.add(w); st.append(w)
        if len(comp) > len(best): best = comp
    bs = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in bs], context='VERTS')
    bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 9000 / max(1, sum(len(p.vertices) - 2 for p in o.data.polygons))); bpy.ops.object.modifier_apply(modifier='d')
    m = o.modifiers.new('so', 'SOLIDIFY'); m.thickness = .006 * s; m.offset = -1; m.use_rim_only = True; bpy.ops.object.modifier_apply(modifier='so')

    kd = KDTree(len(torso | headv)); tv = list(torso | headv)
    for k, i in enumerate(tv): kd.insert(Vector(co[i]), k)
    kd.balance()
    vg = {}
    def add(b, i, w):
        if w <= 0.001: return
        if b not in vg: vg[b] = o.vertex_groups.new(name=b)
        vg[b].add([i], w, 'ADD')
    bv = base.data.vertices
    for v in o.data.vertices:
        p = v.co; t = max(0, min(1, (pelvis.z + .06 * s - p.z) / (.14 * s)))
        if t < 1:
            near = kd.find_n(p, 5); tot = sum(1 / (d + 1e-3) for _, _, d in near)
            for _, k, d in near:
                for g in bv[tv[k]].groups:
                    n = names[g.group]
                    if n in B: add(n, v.index, g.weight * (1 / (d + 1e-3)) / tot * (1 - t))
        if t > 0:
            side = 1 / (1 + math.exp(-p.x / (.035 * s))); knee = B['calf_l'].head_local.z
            legw = min(.72, .15 + .75 * max(0, (pelvis.z - p.z) / pelvis.z)); c = max(0, min(.45, (knee - p.z) / knee))
            add('pelvis', v.index, (1 - legw) * t)
            for sd, w in (('l', side), ('r', 1 - side)): add('thigh_' + sd, v.index, legw * w * (1 - c) * t); add('calf_' + sd, v.index, legw * w * c * t)
    uv = o.data.uv_layers.new(name='UVMap')
    for l in o.data.loops:
        p = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((math.atan2(p.x, -p.y) + math.pi) * .35, p.z)
    mat = bpy.data.materials.new('coat_rain'); mat.use_nodes = True; b = mat.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[(c / 255) ** 2.2 for c in rc['color']], 1); b.inputs['Roughness'].default_value = rc['rough']; mat.use_backface_culling = False
    o.data.materials.clear(); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    md = o.modifiers.new('arm', 'ARMATURE'); md.object = rig; o.parent = rig; o.name = name + '_coat'
    return o


def _w(base, v, n):
    gi = base.vertex_groups[n].index
    for g in v.groups:
        if g.group == gi: return g.weight
    return 0
