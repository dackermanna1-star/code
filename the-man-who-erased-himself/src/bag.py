"""The purple plastic bag, as simulated cloth.  python bag.py <full|empty|drift>  -> /opt/m/work/bag_*.npz"""
import bpy, numpy as np, sys, math
from mathutils import noise, Vector
kind = sys.argv[1]; W, H, D = .34, .40, .15; nx, nz, ny = 30, 13, 36
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
per = [(-W / 2 + W * i / nx, -D / 2) for i in range(nx)] + [(W / 2, -D / 2 + D * i / nz) for i in range(nz)] + [(W / 2 - W * i / nx, D / 2) for i in range(nx)] + [(-W / 2, D / 2 - D * i / nz) for i in range(nz)]; n = len(per)
V, F = [], []; rng = np.random.default_rng(3)
for j in range(ny + 1):
    y = H * j / ny
    for i, (x, z) in enumerate(per):
        k = 1 - .0 * j / ny; g = .75 if kind != 'full' and abs(x) == W / 2 else 1; V.append((x * k, z * k * (1 if kind == 'full' else .5), y))
F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(ny) for i in range(n)]
b0 = len(V)      # the bottom
for a in range(1, nz):
    for i in range(1, nx): V.append((-W / 2 + W * i / nx, (-D / 2 + D * a / nz) * (1 if kind == 'full' else .5), 0))
def bot(i, a):
    if a == 0: return i if i < nx else nx
    if a == nz: return nx + nz + (nx - i)
    if i == 0: return n - a
    if i == nx: return nx + a
    return b0 + (a - 1) * (nx - 1) + i - 1
F += [(bot(i, a), bot(i, a + 1), bot(i + 1, a + 1), bot(i + 1, a)) for a in range(nz) for i in range(nx)]
pins = []; hw = 5      # two handles: strips that rise from the rim, front and back
for side in (0, 1):
    base = lambda i: ny * n + (i if side == 0 else nx + nz + (nx - i)); z = (-D / 2 if side == 0 else D / 2) * (1 if kind == 'full' else .5); i0, i1 = 6, nx - 6 - 3; m = 22; rows = []
    L = [base(i0 + q) for q in range(4)]; R = [base(i1 + q) for q in range(4)]; xl, xr = V[L[0]][0], V[R[3]][0]
    for s in range(1, m):
        t = s / m; a = math.pi * t; cx = 0; r = (xr - xl) / 2; row = []
        for q in range(4): rr = r - (r * .235) * q / 3 * 1.0; x = -math.cos(a) * rr; y = H + math.sin(a) * (rr * 1.05) + .0; row.append(len(V)); V.append((x, z * (1 - .85 * math.sin(a)), y))
        rows.append(row)
    rows = [L] + rows + [R[::-1]]
    F += [(p[q], p[q + 1], r_[q + 1], r_[q]) for p, r_ in zip(rows, rows[1:]) for q in range(3)]
    pins += [v for row in rows[m // 2 - 1:m // 2 + 2] for v in row]
me = bpy.data.meshes.new('bag'); V = [(x + .002 * noise.noise(Vector((x * 30, y * 30, z * 30))), y + .004 * noise.noise(Vector((x * 22, 7 + y * 22, z * 22))), z) for x, y, z in V]; me.from_pydata(V, [], F); me.update(); ob = bpy.data.objects.new('bag', me); sc.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
vg = ob.vertex_groups.new(name='pin'); 
if kind != 'drift': vg.add(pins, 1., 'REPLACE')
c = ob.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = 9; s.mass = .012; s.tension_stiffness = s.compression_stiffness = 22; s.shear_stiffness = 12; s.bending_stiffness = .06; s.tension_damping = s.compression_damping = 6; s.bending_damping = .4; s.air_damping = 1.2; c.collision_settings.use_self_collision = True; c.collision_settings.self_distance_min = .0016; c.collision_settings.distance_min = .003
if kind != 'drift': s.vertex_group_mass = 'pin'
N = {'full': 130, 'empty': 150, 'drift': 420}[kind]; c.point_cache.frame_end = N; sc.frame_end = N; sc.render.fps = 24
if kind == 'full':      # things inside: a few loose boxes and a bundle
    s.mass = .02
    for i, (p, d, r) in enumerate([((-.06, .0, .095), (.17, .10, .16), (.1, .2, .3)), ((.075, .01, .085), (.13, .095, .15), (-.15, .1, -.2)), ((.0, -.005, .235), (.22, .085, .10), (.25, -.12, .15))]):
        bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=r); o = bpy.context.object; o.scale = d; bpy.ops.object.transform_apply(scale=True); m = o.modifiers.new('b', 'BEVEL'); m.width = .022; m.segments = 4; bpy.ops.object.modifier_apply(modifier='b'); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .004
    s.shrink_min = .03
if kind == 'empty': s.mass = .01
def field(t, st, **k):
    e = bpy.data.objects.new(t, None); sc.collection.objects.link(e); bpy.context.view_layer.objects.active = e; bpy.ops.object.select_all(action='DESELECT'); e.select_set(True); bpy.ops.object.forcefield_toggle() if not e.field or e.field.type == 'NONE' else None; e.field.type = t; e.field.strength = st
    for a, v in k.items(): setattr(e.field, a, v)
    return e
if kind == 'empty': f = field('TURBULENCE', .9, size=.5, flow=.2); w = field('WIND', .5); w.rotation_euler = (math.radians(70), 0, .4)
if kind == 'drift': s.effector_weights.gravity = .006; s.air_damping = 5.; s.mass = .02; field('TURBULENCE', 1.1, size=.45, flow=2.); s.use_pressure = True; s.uniform_pressure_force = .05
if kind == 'full':      # the hand that carries it swings a little
    ob.keyframe_insert('rotation_euler', frame=1)
P = []; dg = bpy.context.evaluated_depsgraph_get()
for f in range(1, N + 1):
    sc.frame_set(f); e = ob.evaluated_get(dg); m = e.to_mesh(); a = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', a); P.append(a.reshape(-1, 3)[:, [0, 2, 1]] * (1, 1, -1)); e.to_mesh_clear()
P = np.array(P, np.float32); T = np.array([t for q in F for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))], np.int32); top = P[:, pins].mean(1); np.savez_compressed(f'/opt/m/work/bag_{kind}.npz', P=P, F=T, top=top); print(kind, P.shape, P[-1].min(0), P[-1].max(0), np.abs(np.diff(P[-20:], axis=0)).max())
