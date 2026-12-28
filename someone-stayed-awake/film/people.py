"""Poses the figures. Bodies: Blender Studio's human base meshes (CC0). They are only ever seen from behind, or against the fire,
and each of them has a hide around the shoulders and the hips. There are no children among them: the film shows children only by their real footprints.

usage: people.py BUNDLE.blend OUTDIR      -> OUTDIR/people.blend, one mesh per pose, feet or seat on z = 0, facing -y
"""
import bpy, sys, math, numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
SRC, OUT = sys.argv[1:3]; bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; S = C.scene
with bpy.data.libraries.load(SRC) as (a, b): b.objects = ["GEO-body_male_realistic", "GEO-body_female_realistic"]
BASE = dict(m=b.objects[0], f=b.objects[1])
#          name        parent     head                    tail
J = {"m": [("hips", None, (0, .02, .90), (0, .02, 1.00)), ("spine", "hips", (0, .02, 1.00), (0, .03, 1.18)), ("chest", "spine", (0, .03, 1.18), (0, .05, 1.42)), ("neck", "chest", (0, .05, 1.42), (0, .01, 1.52)), ("head", "neck", (0, .01, 1.52), (0, -.01, 1.69)),
           ("collar", "chest", (.03, .03, 1.40), (.18, .04, 1.37)), ("arm", "collar", (.18, .04, 1.37), (.295, .05, 1.10)), ("fore", "arm", (.295, .05, 1.10), (.385, -.03, .865)), ("hand", "fore", (.385, -.03, .865), (.43, -.07, .73)),
           ("thigh", "hips", (.09, .01, .87), (.135, .03, .49)), ("shin", "thigh", (.135, .03, .49), (.185, .08, .08)), ("foot", "shin", (.185, .08, .08), (.22, -.10, .02))]}
J["f"] = [(n, p, tuple(np.array(h) * (.95, .95, .972)), tuple(np.array(t) * (.95, .95, .972))) for n, p, h, t in J["m"]]
def rig(sex):
    src = BASE[sex]; me = src.data.copy(); o = bpy.data.objects.new("body", me); S.collection.objects.link(o); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3); v[:, 2] -= v[:, 2].min()
    # a lower, longer skull with a brow: the one thing all the candidates have in common
    top = 1.69 if sex == "m" else 1.64; e = top - .115; k = np.clip((v[:, 2] - e) / .05, 0, 1); k = k * k * (3 - 2 * k); v[:, 2] -= k * (v[:, 2] - e) * .30; hd = v[:, 2] > top - .22; v[hd, 1] = np.where(v[hd, 1] > 0, v[hd, 1] * 1.12, v[hd, 1]); br = np.exp(-((v[:, 2] - e) / .012) ** 2) * (v[:, 1] < -.07) * (np.abs(v[:, 0]) < .06); v[:, 1] -= br * .010
    # broader and heavier than us
    if sex == "m": tr = np.clip((v[:, 2] - .75) / .2, 0, 1) * np.clip((1.45 - v[:, 2]) / .1, 0, 1); v[:, 0] *= 1 + .05 * tr; v[:, 1] *= 1 + .07 * tr
    me.vertices.foreach_set("co", v.ravel()); me.update(); arm = bpy.data.armatures.new("a"); A = bpy.data.objects.new("rig", arm); S.collection.objects.link(A); C.view_layer.objects.active = A; bpy.ops.object.mode_set(mode="EDIT"); B = {}
    for n, p, h, t in J[sex]:
        for s, q in ((("", 1),) if n in ("hips", "spine", "chest", "neck", "head") else ((".L", 1), (".R", -1))):
            x = arm.edit_bones.new(n + s); x.head = (h[0] * q, h[1], h[2]); x.tail = (t[0] * q, t[1], t[2]); x.parent = B.get((p or "") + s) or B.get(p); B[n + s] = x
    bpy.ops.object.mode_set(mode="OBJECT"); bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); A.select_set(True); C.view_layer.objects.active = A; bpy.ops.object.parent_set(type="ARMATURE_AUTO"); o.modifiers[-1].use_deform_preserve_volume = True; return o, A
ORDER = ["hips", "spine", "chest", "neck", "head"] + [n + s for s in (".L", ".R") for n in ("collar", "arm", "fore", "hand", "thigh", "shin", "foot")]
def pose(name, sex, D, scale=1.0, head=1.0, roll=None, seed=0):
    """D: bone -> direction it points in. ("x" mirrored for .R unless given.)"""
    o, A = rig(sex); PB = A.pose.bones; r = np.random.default_rng(seed)
    for n in ORDER:
        d = D.get(n); base = n.split(".")[0]
        if d is None and base in D: d = D[base]; d = (d[0] * (-1 if n.endswith(".R") else 1), d[1], d[2])
        if d is None: continue
        pb = PB[n]; C.view_layer.update(); m = pb.matrix.copy(); cur = m.to_3x3() @ Vector((0, 1, 0)); want = (Vector(d).normalized() + Vector(r.normal(0, .035, 3))).normalized(); q = cur.rotation_difference(want); loc = m.to_translation(); pb.matrix = Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ m.to_3x3().to_4x4()
    C.view_layer.update(); 
    if head != 1: PB["head"].scale = (head,) * 3; PB["neck"].scale = (1.0,) * 3
    C.view_layer.update(); dg = C.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev); hm = A.matrix_world @ PB["head"].matrix @ A.data.bones["head"].matrix_local.inverted()
    p = bpy.data.objects.new(name, me); S.collection.objects.link(p); p.vertex_groups.clear(); n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    # hair: ribbons that grow from the scalp and hang
    rest = np.empty(n * 3, np.float32); o.data.vertices.foreach_get("co", rest); rest = rest.reshape(-1, 3); no = np.empty(n * 3, np.float32); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3); top = rest[:, 2].max(); hairline = (rest[:, 2] > top - .035 - .10 * np.clip((rest[:, 1] + .05) / .10, 0, 1.2)) & (np.abs(rest[:, 0]) < .1) & (rest[:, 2] > top - .16); idx = np.where(hairline)[0]
    # first some locks, which fall, and lie on the skull and the shoulders instead of going through them; then every hair follows its lock
    nz = lambda x: x / (np.linalg.norm(x, axis=1, keepdims=True) + 1e-9); tree = BVHTree.FromPolygons(v.tolist(), [list(f_.vertices) for f_ in me.polygons]); low = np.array([rest[f_.vertices[0], 2] < top - .225 for f_ in me.polygons])
    ng, seg = 520, 10; gi = r.choice(idx, ng); Lg = r.uniform(.10, .23, ng) * (1.25 if sex == "f" else 1); Q = v[gi] + no[gi] * .003; d = no[gi] * .70 + r.normal(0, .24, (ng, 3)); G = [Q.copy()]
    for i in range(seg):
        d = nz(nz(d) + np.array([0, .02, -.46]) + r.normal(0, .13, d.shape)); Q = Q + d * (Lg / seg)[:, None]
        for j in range(ng):
            at, nn, fi, _ = tree.find_nearest(Vector(Q[j]))
            if at is None: continue
            gap = .040 if low[fi] else .004 + .0011 * i
            if (Vector(Q[j]) - at).dot(nn) < gap: Q[j] = np.array(at + nn * gap)
        G.append(Q.copy())
    G = np.stack(G); tot = 15000; pick = r.choice(idx, tot); P0 = v[pick] + r.normal(0, .003, (tot, 3)); near = np.concatenate([((P0[k:k + 500, None] - G[0][None]) ** 2).sum(2).argmin(1) for k in range(0, tot, 500)]); off = P0 - G[0][near]; cutf = r.uniform(.62, 1.0, tot); w = r.uniform(.0005, .0010, tot)[:, None]; ph = r.random((tot, 3)) * 6.28; V = []; prev = P0 - no[pick] * .01
    for i in range(seg + 1):
        u = i / seg * cutf * seg; k0 = np.minimum(u.astype(int), seg - 1); fr = (u - k0)[:, None]; P = G[k0, near] * (1 - fr) + G[k0 + 1, near] * fr + off * (1 - .70 * (i / seg) ** .7) + .0034 * (i / seg) * np.sin(ph + i * 1.15); d = nz(P - prev); prev = P
        side = nz(np.cross(d, r.normal(0, 1, 3))); ww = w * (1 - .8 * i / seg); V += [P - side * ww, P + side * ww]
    V = np.stack(V, 1).reshape(-1, 3); st = 2 * (seg + 1); F = [(j * st + 2 * i, j * st + 2 * i + 1, j * st + 2 * i + 3, j * st + 2 * i + 2) for j in range(tot) for i in range(seg)]; hm_ = bpy.data.meshes.new(name + "_hair"); hm_.from_pydata(V.tolist(), [], F); hm_.update(); ho = bpy.data.objects.new(name + "_hair", hm_); S.collection.objects.link(ho); ho.parent = p
    # a pelt: one loose piece from the shoulders to the thighs, open at the front, with a ragged edge and fur
    HV, HF = [], []; q = np.array([list(p_.vertices) for p_ in me.polygons if len(p_.vertices) == 4]); T = 1.69 if sex == "m" else 1.64; rz = rest / T; ax = np.abs(rz[:, 0])
    for lo_, hi_, wide, off in ((.43, .885, .165, .034),):
        w_ = (rz[:, 2] > lo_ + .022 * np.sin(rz[:, 0] * 70 + seed) + .016 * np.sin(rz[:, 0] * 190 + rz[:, 1] * 150 + seed * 3)) & (rz[:, 2] < hi_ - .06 * np.clip(ax - .06, 0, 1)) & (ax < wide)
        fq = q[w_[q].all(1)]; u, inv = np.unique(fq, return_inverse=True); fq = inv.reshape(-1, 4); hv = v[u] + no[u] * off; nb = [[] for _ in u]
        for a_ in fq:
            for i_ in range(4): nb[a_[i_]] += [a_[i_ - 1], a_[(i_ + 1) % 4]]
        for _ in range(26): hv = hv * .45 + .55 * np.array([hv[x_].mean(0) if x_ else hv[k_] for k_, x_ in enumerate(nb)])
        hv = v[u] + no[u] * np.maximum(((hv - v[u]) * no[u]).sum(1), off * .55)[:, None] + ((hv - v[u]) - ((hv - v[u]) * no[u]).sum(1)[:, None] * no[u]) * .8
        hv += no[u] * (.012 * np.sin(rest[u, 0] * 55 + rest[u, 2] * 21 + seed) * np.sin(rest[u, 2] * 34 + seed * 2) + r.normal(0, .0016, len(u)))[:, None]; b_ = sum(len(x_) for x_ in HV); HV.append(hv); HF.append(fq + b_)
    # and one across the lap of everybody who sits, from the belly to the knees, hanging down in front
    pt = lambda b_: np.array(A.matrix_world @ PB[b_].head); kl, kr, hp = pt("shin.L"), pt("shin.R"), pt("hips")
    if min(kl[2], kr[2]) > hp[2] - .25 and not name.startswith("sleep"):
        nu, nv = 25, 29; uu = np.linspace(-1, 1, nu); g_ = []; low_ = v[:, 2].min() + .03; kc = (kl + kr) / 2; fw = kc - hp; fw[2] = 0; run_ = max(np.linalg.norm(fw), .12); fw = fw / run_; wide_ = np.linalg.norm(kl - kr); wf = 1.16 if wide_ < .5 else .62; lift = .098 if wide_ < .5 else .060
        for i_ in range(nv):
            q_ = i_ / (nv - 1); f_ = min(q_ / .55, 1.0); h_ = max(q_ - .55, 0) / .45
            for u_ in uu:
                kn = kr + (kl - kr) * (u_ * wf + 1) / 2; at_ = hp + np.array([kl[0] - kr[0], kl[1] - kr[1], 0]) / wide_ * u_ * .20 + fw * .10 + np.array([0, 0, .10]); P_ = at_ * (1 - f_) + kn * f_; sag = (1 - u_ * u_) * min(.10, wide_ * .16) * math.sin(math.pi * min(f_, .9) * .75)
                P_ = P_ + np.array([0, 0, lift - sag]) + fw * (.085 * math.sin(math.pi / 2 * min(h_ * 3, 1)) + .012 * math.sin(u_ * 9 + seed) * h_); P_[2] -= h_ * (.26 + .035 * math.sin(u_ * 7 + seed * 2) + .02 * math.sin(u_ * 19 + seed)); P_[2] = max(P_[2], low_); g_.append(P_)
        b_ = sum(len(x_) for x_ in HV); k_ = np.arange(nu * nv).reshape(nv, nu); q4 = np.stack([k_[:-1, :-1], k_[1:, :-1], k_[1:, 1:], k_[:-1, 1:]], -1).reshape(-1, 4); g_ = np.array(g_); n_ = np.cross(g_[q4[0, 1]] - g_[q4[0, 0]], g_[q4[0, 3]] - g_[q4[0, 0]]); q4 = q4 if n_[2] > 0 else q4[:, ::-1]; HV.append(g_); HF.append(q4 + b_)
    # those who stand have a second hide wrapped around the hips, down to the knees
    if max(kl[2], kr[2]) <= hp[2] - .25 and not name.startswith("sleep"):
        nu, nv = 56, 16; th = np.linspace(0, 2 * math.pi, nu, endpoint=False); g_ = []; mid = (kl + kr) / 2; sx, sy = abs(kl[0] - kr[0]) / 2, abs(kl[1] - kr[1]) / 2
        for i_ in range(nv):
            q_ = i_ / (nv - 1); c_ = (hp + np.array([0, .01, .06])) * (1 - q_) + (mid + np.array([0, .01, .02])) * q_; rx, ry = .205 + (sx + .125 - .205) * q_, .160 + (sy + .135 - .160) * q_; fold = 1 + q_ * (.055 * np.sin(th * 7 + seed) + .035 * np.sin(th * 12 + seed * 2)); z_ = c_[2] - q_ ** 3 * (.030 * np.sin(th * 5 + seed) + .022 * np.sin(th * 17 + seed * 3)); g_.append(np.stack([c_[0] + rx * fold * np.cos(th), c_[1] + ry * fold * np.sin(th), z_], 1))
        b_ = sum(len(x_) for x_ in HV); k_ = np.arange(nu * nv).reshape(nv, nu); k2 = np.roll(k_, -1, 1); HV.append(np.concatenate(g_)); HF.append(np.stack([k_[:-1], k_[1:], k2[1:], k2[:-1]], -1).reshape(-1, 4) + b_)
    hd_ = bpy.data.meshes.new(name + "_hide"); hd_.from_pydata(np.concatenate(HV).tolist(), [], np.concatenate(HF).tolist()); hd_.update(); do = bpy.data.objects.new(name + "_hide", hd_); S.collection.objects.link(do); do.parent = p; md = do.modifiers.new("s", "SOLIDIFY"); md.thickness = .010; md.offset = 1; md = do.modifiers.new("u", "SUBSURF"); md.levels = md.render_levels = 2
    for f_ in hd_.polygons: f_.use_smooth = True
    fv = np.concatenate(HV); fq = np.concatenate(HF); fn = np.empty(len(fv) * 3, np.float32); hd_.vertices.foreach_get("normal", fn); fn = fn.reshape(-1, 3); nf = 26000; e_ = fq[r.integers(0, len(fq), nf)]; bw = r.dirichlet((1, 1, 1, 1), nf)[..., None]; P = (fv[e_] * bw).sum(1) + (fn[e_] * bw).sum(1) * .010; d = (fn[e_] * bw).sum(1) * .55 + np.array([0, .05, -.75]) + r.normal(0, .22, (nf, 3)); L = r.uniform(.018, .042, nf); w = r.uniform(.0005, .0011, nf)[:, None]; V = []; seg = 3
    for i in range(seg + 1): d = d / np.linalg.norm(d, axis=1, keepdims=True); side = np.cross(d, fn[e_[:, 0]] + 1e-3); side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9; ww = w * (1 - .85 * i / seg); V += [P - side * ww, P + side * ww]; P = P + d * (L / seg)[:, None]; d = d + np.array([0, 0, -.30]) + r.normal(0, .08, d.shape)
    V = np.stack(V, 1).reshape(-1, 3); st = 2 * (seg + 1); F = [(j * st + 2 * i, j * st + 2 * i + 1, j * st + 2 * i + 3, j * st + 2 * i + 2) for j in range(nf) for i in range(seg)]; fu_ = bpy.data.meshes.new(name + "_fur"); fu_.from_pydata(V.tolist(), [], F); fu_.update(); fo = bpy.data.objects.new(name + "_fur", fu_); S.collection.objects.link(fo); fo.parent = p
    lo = v[:, 2].min(); c = v.mean(0); M = Matrix.Scale(scale, 4) @ Matrix.Translation((-c[0], -c[1], -lo))
    if roll: M = Matrix.Rotation(roll, 4, "X") @ M
    me.transform(M); hm_.transform(M); hd_.transform(M); fu_.transform(M)
    if roll: z = min(q.co.z for q in me.vertices); T = Matrix.Translation((0, 0, -z)); me.transform(T); hm_.transform(T); hd_.transform(T); fu_.transform(T)
    for f in me.polygons: f.use_smooth = True
    print(name, "height %.2f" % max(q.co.z for q in me.vertices)); bpy.data.objects.remove(o); bpy.data.objects.remove(A); return p
sit = dict(hips=(0, -.10, 1), spine=(0, -.42, 1), chest=(0, -.72, 1), neck=(0, -1.0, .8), head=(0, -.65, 1), collar=(1, -.45, .05), arm=(.22, -.80, -.62), fore=(-.55, -.80, .10), hand=(-.5, -.75, -.45), thigh=(.30, -.80, .55), shin=(-.02, -.34, -1), foot=(.15, -1, -.22))
pose("keeper", "m", sit, seed=1)
pose("feed", "m", {**sit, "chest": (.05, -.85, .9), "arm.R": (-.08, -.95, -.42), "fore.R": (.10, -1, -.18), "hand.R": (.05, -1, -.15), "head": (0, -.8, .8)}, seed=2)
pose("cross", "f", dict(hips=(0, -.08, 1), spine=(0, -.30, 1), chest=(0, -.50, 1), neck=(0, -.8, .9), head=(.1, -.5, 1), collar=(1, -.2, -.05), arm=(.25, -.35, -1), fore=(-.35, -.95, -.25), hand=(-.6, -.7, -.3), thigh=(.85, -.62, .10), shin=(-1, -.30, -.16), foot=(-.6, -.8, -.1)), .96, seed=3)
pose("squat", "m", dict(hips=(0, -.42, 1), spine=(0, -.62, 1), chest=(0, -.85, 1), neck=(0, -.9, .7), head=(-.15, -.5, 1), collar=(1, -.5, 0), arm=(.20, -.75, -.75), fore=(-.45, -.90, .25), hand=(-.3, -.8, -.6), thigh=(.42, -.92, .28), shin=(-.08, .42, -1), foot=(.2, -1, -.30)), 1.02, seed=4)
pose("lean", "f", dict(hips=(0, .25, 1), spine=(0, .12, 1), chest=(0, -.22, 1), neck=(0, -.6, 1), head=(.2, -.4, 1), collar=(1, .1, 0), arm=(.35, .45, -1), fore=(.12, .30, -1), hand=(.3, .8, -.35), thigh=(.25, -1, .12), shin=(.05, -.92, -.42), foot=(.25, -.6, .8)), .95, seed=5)
stand = dict(hips=(0, -.02, 1), spine=(0, -.12, 1), chest=(0, -.22, 1), neck=(0, -.5, 1), head=(0, -.25, 1), collar=(1, -.1, -.05), arm=(.30, -.15, -1), fore=(.12, -.50, -1), hand=(0, -.4, -1), thigh=(.20, -.12, -1), shin=(.08, .12, -1), foot=(.2, -1, -.25))
pose("elephant", "m", {**stand, "spine": (0, -.35, 1), "chest": (0, -.55, 1), "head": (0, -.45, 1), "arm.R": (.30, -1, .12), "fore.R": (.42, -.95, .55), "hand.R": (0, -.55, 1), "arm.L": (.55, .30, -.85), "fore.L": (.20, .15, -1), "thigh.L": (.25, -.45, -1), "shin.L": (.05, .30, -1)}, 1.0, seed=8)
pose("stand", "m", stand, 1.03, seed=9); pose("standf", "f", {**stand, "arm.L": (.25, -.45, -1), "fore.L": (-.5, -.9, .3)}, .97, seed=10)
curl = dict(hips=(0, -.15, 1), spine=(0, -.40, 1), chest=(0, -.60, 1), neck=(0, -.9, 1), head=(0, -.8, 1), collar=(1, -.6, 0), arm=(.05, -.95, -.30), fore=(-.25, -.75, .65), hand=(-.3, -.6, .8), thigh=(.10, -1, -.22), shin=(0, .55, -1), foot=(0, -.6, -1))
def lie(name, sex, scale, seed, head=1.0):
    p = pose(name, sex, curl, scale, head, None, seed); R = Matrix.Rotation(math.radians(90), 4, "Y")
    for q in (p, *p.children): q.data.transform(R)
    z = min(x.co.z for x in p.data.vertices); [q.data.transform(Matrix.Translation((0, 0, -z))) for q in (p, *p.children)]
lie("sleep1", "m", 1.0, 12); lie("sleep2", "f", .95, 13)
for x in list(BASE.values()): bpy.data.objects.remove(x)
bpy.data.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/people.blend")
