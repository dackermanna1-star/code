"""Poses the MIT-licensed WebXR "generic-hand" mesh. Local frame: fingers -Z, palm faces -X, thumb +Y (right hand)."""
import numpy as np, math, bpy
from meshlib import *
F = ("index-finger", "middle-finger", "ring-finger", "pinky-finger"); PN = np.array([-1., 0, 0])
def load(path):
    bpy.ops.import_scene.gltf(filepath=path); o = [q for q in bpy.context.selected_objects if q.type == "MESH" and "hand" in q.name.lower()][0]; arm = [q for q in bpy.context.selected_objects if q.type == "ARMATURE"][0]; me = o.data
    v = np.array([o.matrix_world @ p.co for p in me.vertices]); J = {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}; names = [g.name for g in o.vertex_groups]; W = np.zeros((len(v), len(names)))
    for i, p in enumerate(me.vertices):
        for g in p.groups: W[i, g.group] = g.weight
    f = np.array([(p.vertices[0], p.vertices[k], p.vertices[k+1]) for p in me.polygons for k in range(1, len(p.vertices) - 1)])
    _, ix, inv = np.unique(np.round(v, 5), axis=0, return_index=True, return_inverse=True); f = inv.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]; v, W = v[ix], W[ix]; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    for q in list(bpy.data.objects): bpy.data.objects.remove(q)
    return dict(v=v, f=f, W=W, J=J, names=names)
def A(R, p): T = np.eye(4); T[:3, :3] = R; T[:3, 3] = p - R @ p; return T
PAD = nrm(np.array([-.62, -.78, -.1]))    # where the ball of the relaxed thumb looks
def joints(H, bends, th):
    """bends: four (mcp, pip, dip, spread) in radians; th: rotation vector at the thumb root (3), bend of its two outer joints (2)"""
    J = H["J"]; T = {n: np.eye(4) for n in H["names"]}
    for n, (a, b, c, s) in zip(F, bends):
        P = [J[n + k] for k in ("-phalanx-proximal", "-phalanx-intermediate", "-phalanx-distal", "-tip")]; d = nrm(P[1] - P[0]); ax = nrm(np.cross(d, PN)); t1 = A(rot(PN, s) @ rot(ax, a), P[0]); t2 = t1 @ A(rot(ax, b), P[1]); t3 = t2 @ A(rot(ax, c), P[2])
        for k, t in (("-phalanx-proximal", t1), ("-phalanx-intermediate", t2), ("-phalanx-distal", t3), ("-tip", t3)): T[n + k] = t
    P = [J["thumb-" + k] for k in ("metacarpal", "phalanx-proximal", "phalanx-distal", "tip")]; ax = nrm(np.cross(nrm(P[3] - P[1]), PAD)); w = np.linalg.norm(th[:3]); t = A(rot(np.asarray(th[:3]) / w, w) if w > 1e-6 else np.eye(3), P[0]); T["thumb-metacarpal"] = t
    t = t @ A(rot(ax, th[3]), P[1]); T["thumb-phalanx-proximal"] = t; t = t @ A(rot(ax, th[4]), P[2]); T["thumb-phalanx-distal"] = T["thumb-tip"] = t; return T
def at(H, T, bone, p): return (T[bone] @ np.r_[p, 1])[:3]
def ftip(H, T, n): return at(H, T, n + "-tip", H["J"][n + "-tip"])
def thumb_to(H, bends, goal, face=None, reg=.004):
    """bring the thumb tip to a point (and its ball to look along `face`)"""
    from scipy.optimize import least_squares
    def e(x):
        T = joints(H, bends, x); r = [(ftip(H, T, "thumb") - goal) * 100, np.asarray(x[:3]) * reg * 60, (np.asarray(x[3:]) - .35) * reg * 40]
        if face is not None: r.append((T["thumb-tip"][:3, :3] @ PAD - face) * .35)
        return np.concatenate(r)
    return least_squares(e, [0, 0, 0, .3, .3], bounds=([-1.6] * 3 + [-.2, -.2], [1.6] * 3 + [1.1, 1.3])).x
def nail(c, up, d, w=.0052, l=.0066):
    n = 9; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); q = np.sqrt(np.maximum(0, 1 - np.abs(v) ** 3.2)) if 0 else (1 - .22 * np.maximum(0, v) ** 4 - .30 * np.maximum(0, -v) ** 3); x = u * w * q; y = v * l; z = -.0019 * u ** 2 * q - .0011 * v ** 2 + .0004; s = nrm(np.cross(d, up)); V = c + x.ravel()[:, None] * s + y.ravel()[:, None] * d + z.ravel()[:, None] * up; m = M(V, grid(n, n), None, "skin"); k = (m.n @ up).mean()
    if k < 0: m.f = m.f[:, ::-1]; m.n = -m.n
    m.mask[:, 3] = 1; m.mask[:, 0] = np.where(np.abs(v.ravel()) > .9, .35, 0); return m
def pose(H, bends, th, sub=1):
    T = joints(H, bends, th); J = H["J"]
    M_ = np.stack([T[n] for n in H["names"]]); h = np.c_[H["v"], np.ones(len(H["v"]))]; v = np.einsum("vj,jab,vb->va", H["W"], M_, h)[:, :3]
    tips = {n: ftip(H, T, n) for n in F + ("thumb",)}; mid = {n: at(H, T, n + "-phalanx-distal", J[n + "-phalanx-distal"]) for n in F}; mid.update({n + "2": at(H, T, n + "-phalanx-intermediate", J[n + "-phalanx-intermediate"]) for n in F}); fr = {}
    for n in F: d = nrm(J[n + "-tip"] - J[n + "-phalanx-distal"]); R = T[n + "-tip"][:3, :3]; fr[n] = (R @ nrm(-PN - d * (-PN @ d)), R @ d)
    d = nrm(J["thumb-tip"] - J["thumb-phalanx-distal"]); R = T["thumb-tip"][:3, :3]; fr["thumb"] = (R @ nrm(-PAD - d * (-PAD @ d)), R @ d)
    me = bpy.data.meshes.new("h"); me.from_pydata(v.tolist(), [], H["f"].tolist()); o = bpy.data.objects.new("h", me); bpy.context.scene.collection.objects.link(o); md = o.modifiers.new("s", "SUBSURF"); md.levels = sub; md.render_levels = sub; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    V = np.array([p.co for p in e.vertices]); Fc = np.array([t.vertices for t in e.loop_triangles]); bpy.data.objects.remove(o); m = M(V, Fc, None, "skin")
    # tint: redness over knuckles and tips (stain), creases stay darker (dirt)
    red = np.zeros(len(V))
    for p in list(tips.values()) + [q for k, q in mid.items()]: red = np.maximum(red, np.exp(-(np.linalg.norm(V - p, axis=1) / .013) ** 2))
    m.mask[:, 1] = red
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    bv = BVHTree.FromPolygons(m.v.tolist(), m.f.tolist()); out = [m]
    for n in F + ("thumb",):
        up, d = fr[n]; k = 1.28 if n == "thumb" else .8 if n[0] == "p" else 1.; c0 = tips[n] - d * .0015 * k; hit = bv.ray_cast(Vector(c0 + up * .03), Vector(-up), .05)
        if hit[0] is not None: out.append(nail(np.array(hit[0]) + up * .0002, nrm(np.array(hit[1]) * .5 + up * .5) if hit[1] @ Vector(up) > 0 else up, d, .0056 * k, .0066 * k))
    return join(out), dict(tips=tips, mid=mid, fr=fr, T=T)
def sleeve(rng, L_=.40, z0=.055):
    n, k = 90, 40; z = np.linspace(0, 1, n); a = np.linspace(0, TAU, k, endpoint=False); V = []; ph = rng.uniform(0, 6, 8)
    for i, t in enumerate(z):
        r = .034 + .020 * min(1, t * 2.4) + .012 * t; cuff = t < .10; w = (.0007 * np.cos(a * 30) if cuff else (.0045 * np.sin(t * 46 + 2.2 * np.sin(a + ph[0]) + ph[1]) * (.5 + .5 * np.sin(a * 2 + t * 7 + ph[2])) + .0035 * np.sin(t * 24 - 1.6 * np.cos(a * 2 + ph[3]) + ph[4])) * min(1, (t - .10) * 8)); r = r - (.004 if cuff else 0) + w
        if t < .012: r = r - .003
        V.append(np.c_[.022 * 0 + (r * .86) * np.cos(a) + .034, r * np.sin(a) - .012, np.full(k, z0 + t * L_)])
    v = np.vstack(V); f = grid(k, n, wrap_u=True); m = M(v, f, None, "sleeve"); c = v.mean(0); out = ((m.v - [.034, -.012, 0]) * [1, 1, 0] * m.n).sum(1).mean()
    if out < 0: m.f = m.f[:, ::-1]; m.n = -m.n
    b = m.copy(); b.f = b.f[:, ::-1]; b.n = -b.n; b.v = b.v + b.n * .0015; keep = b.v[b.f[:, 0], 2] < z0 + .05; b.f = b.f[keep]; return join([m, b])
