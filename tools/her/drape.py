import sys, pickle, time; from cloth import *; from jacket import SH, EL, WR
from subd import subdivide
bend, name, frames = float(sys.argv[1]), sys.argv[2], int(sys.argv[3]); t0 = time.time()
V, Q = pickle.load(open('../jshell.pkl', 'rb')); S, Q2 = subdivide(len(V), [list(map(int, q)) for q in Q]); v = S @ V; r = rest()['r']
bv = bvh(r[:NB], BT)
rng = np.random.default_rng(3); la, lb = np.linalg.norm(EL - SH), np.linalg.norm(WR - EL); s1 = np.array([1, -1, 1])
def longer(v):
    o = v.copy()
    for sg in (1, -1):
        m = np.array([1, sg, 1]); p = v * m; ua, ub = (EL - SH) / la, (WR - EL) / lb; a = sm(.17, .215, p[:, 1] + .35 * np.maximum(0, 1.40 - p[:, 2])) * (p[:, 1] > .1); f = (p - EL) @ ub > 0; ta = np.clip((p - SH) @ ua, 0, None); tb = np.maximum((p - EL) @ ub, 0); ex = np.where(f, la * .055 + tb * .125, np.minimum(ta, la) * .055)[:, None]; dr = np.where(f[:, None], ub, ua); ax = np.where(f[:, None], EL + ub * tb[:, None], SH + ua * np.minimum(ta, la)[:, None]); o = o + ((dr * ex + (p - ax) * .035) * a[:, None]) * m
    b = sm(1.30, 1.10, v[:, 2]) * (np.abs(v[:, 1]) < .19); o[:, 2] -= b * .010; return o
C = bpy.context; s = C.scene; s.frame_end = frames; s.gravity = (0, 0, -9.81)
body = obj_('body', r[:NB], [f for f, g in zip(F, FG) if g == 'body' and True]); body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .0035; body.collision.cloth_friction = 12
o = obj_('coat', v, Q2); o.shape_key_add(name='Basis'); k = o.shape_key_add(name='rest'); L = longer(v); k.data.foreach_set('co', L.ravel()); k.value = 0
g = o.vertex_groups.new(name='pin'); sgn = np.abs(v[:, 1]); tw = ((v * [1, 1, 1])[:, None] * np.array([[1, 1, 1], [1, -1, 1]]) - EL) @ ((WR - EL) / lb) / lb; pin = np.maximum(np.where((sgn < .105) & (v[:, 2] > 1.425), 1., 0), np.where((sgn > .2) & (tw.max(1) > .88), 1., 0)); pin = np.maximum(pin, .02 * (v[:, 0] > .06) * (v[:, 2] < 1.2))
for i in np.where(pin > 0)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
m = o.modifiers.new('cloth', 'CLOTH'); c = m.settings; c.quality = 7; c.mass = .28; c.tension_stiffness = c.compression_stiffness = 35; c.shear_stiffness = 14; c.bending_stiffness = bend; c.tension_damping = c.compression_damping = 12; c.shear_damping = 8; c.bending_damping = 1.; c.air_damping = 3; c.vertex_group_mass = 'pin'; c.pin_stiffness = 1; c.rest_shape_key = k; k2 = m.collision_settings; k2.collision_quality = 3; k2.distance_min = .003; k2.use_self_collision = False
for f in range(1, frames + 1):
    s.frame_set(f)
    if f % 10 == 0:
        dg = C.evaluated_depsgraph_get(); e = o.evaluated_get(dg); w = np.array([p.co for p in e.data.vertices]); print(name, f, round(time.time() - t0), 's max move', np.linalg.norm(w - v, axis=1).max().round(4), flush=True); pickle.dump((w, Q2, V, Q), open(f'../jdrape_{name}.pkl', 'wb'))
