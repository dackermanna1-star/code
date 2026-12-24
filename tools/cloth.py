"""Simulated fabrics (Blender cloth). usage: cloth.py <work> <name>  ->  work/cloth_<name>.npz in runtime axes."""
import sys, bpy, numpy as np, math
from mathutils import noise, Vector
W, name = sys.argv[1], sys.argv[2]
#  name: cloth (w,l,nx,ny), start centre, colliders [(cx,cy,cz,sx,sy,sz,round)], frames, stiffness, thickness, yaw
S = dict(
 duvet=((2.75, 1.95, 110, 80), (0, .62, .30), [(0, .29, 0, 2.0, .58, 2.14, .06)], 70, 6, .035, 0),
 throw=((2.5, .75, 100, 34), (0, .72, .55), [(0, .30, 0, 2.12, .64, 2.2, .08)], 70, 1.2, .010, .06),
 sofathrow=((.85, 1.7, 40, 80), (0, .95, .1), [(0, .42, -.32, 1.4, .84, .24, .09), (0, .21, .2, 1.4, .46, 1.0, .08)], 80, 1.0, .009, .12),
 towel=((.95, 1.75, 46, 84), (0, .10, 0), [], 45, 3, .008, 0),
)
(w, l, nx, ny), c, cols, frames, stiff, thick, yaw = S[name]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def add(me, n): o = bpy.data.objects.new(n, me); sc.collection.objects.link(o); return o
for cx, cy, cz, sx, sy, sz, r in cols:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cx, -cz, cy)); o = bpy.context.object; o.scale = (sx, sz, sy); bpy.ops.object.transform_apply(location=False, scale=True)
    m = o.modifiers.new('b', 'BEVEL'); m.width = r; m.segments = 4; o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .012; o.collision.cloth_friction = 30
bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object
if name == 'towel':   # lay over gently uneven sand
    bpy.ops.object.delete(); bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=90, size=3); g = bpy.context.object
    for v in g.data.vertices: v.co.z = .035 * noise.noise(Vector((v.co.x * 2.2, v.co.y * 2.2, 3))) + .012 * noise.noise(Vector((v.co.x * 7, v.co.y * 7, 9)))
g.modifiers.new('c', 'COLLISION'); g.collision.thickness_outer = .01; g.collision.cloth_friction = 40
V, F = [], []; ca, sa = math.cos(yaw), math.sin(yaw)
for i in range(nx):
    for j in range(ny):
        x, z = (i / (nx - 1) - .5) * w, (j / (ny - 1) - .5) * l; n = noise.noise(Vector((x * 1.7, z * 1.7, 1.3))) * .05 + noise.noise(Vector((x * 5, z * 5, 4))) * .02
        s = 1.035 if name in ('towel',) else 1.0
        V.append((c[0] + (x * ca + z * sa) / s, -(c[2] + (-x * sa + z * ca) / s), c[1] + .05 + abs(n)))
for i in range(nx - 1):
    for j in range(ny - 1): a = i * ny + j; F.append((a, a + 1, a + ny + 1, a + ny))
me = bpy.data.meshes.new('cl'); me.from_pydata(V, [], F); cl = add(me, 'cl'); bpy.context.view_layer.objects.active = cl
m = cl.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 6; s.mass = .25; s.tension_stiffness = 18; s.compression_stiffness = 18; s.shear_stiffness = 8; s.bending_stiffness = stiff; s.air_damping = 2
m.collision_settings.distance_min = .008; m.collision_settings.use_self_collision = name != 'towel'; m.collision_settings.self_distance_min = .006; m.collision_settings.collision_quality = 3
m.point_cache.frame_end = frames
for f in range(1, frames + 1): sc.frame_set(f)
ev = cl.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co[:] for v in ev.vertices]); P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], -1)
np.savez(f'{W}/cloth_{name}.npz', P=P.reshape(nx, ny, 3), t=thick, w=w, l=l); print(name, P.min(0), P.max(0))
