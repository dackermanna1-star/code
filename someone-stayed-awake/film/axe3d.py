"""Films the stone (Blender Cycles).   usage: axe3d.py making|real|kin OUTDIR [--sec 12] [--w 1920] [--spp 32] [--only 0,40] [--part 0/2]

making: the cobble from axe.py loses its flakes, one at each strike (strikes.json holds the times)     real: the scan itself, light raking across it     kin: every scan in the same pose, one after another
"""
import bpy, sys, os, math, json, time, glob, numpy as np
from mathutils import Vector, Matrix
A = sys.argv; MODE, OUT = A[1:3]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
D = os.environ["DAWN"]; SEC, RW, SPP, ONLY, FPS = opt("--sec", 12.0), opt("--w", 1920), opt("--spp", 32), opt("--only", ""), 24; PART = [int(x) for x in opt("--part", "0/1").split("/")]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; sm = lambda x: (lambda c: c * c * (3 - 2 * c))(min(1, max(0, x)))
def mesh(name, v, f, smooth=True):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); n = f.shape[1]; me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, n)); me.polygons.foreach_set("loop_total", np.full(len(f), n)); me.polygons.foreach_set("use_smooth", np.full(len(f), smooth)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def relief(name, t, b, p, cort_t, cort_b, thin=.0):
    """a solid between two height maps (mm in, dm out)"""
    ok = t - b > thin; H, W = t.shape; X, Y = np.meshgrid((np.arange(W) - W / 2 + .5) * p, (np.arange(H) - H / 2 + .5) * p); near = np.zeros_like(ok); near[1:-1, 1:-1] = ok[1:-1, 1:-1] | ok[:-2, 1:-1] | ok[2:, 1:-1] | ok[1:-1, :-2] | ok[1:-1, 2:]; m = (t + b) / 2; t, b = np.where(ok, t, m), np.where(ok, b, m); q = near[:-1, :-1] & near[1:, :-1] & near[:-1, 1:] & near[1:, 1:] & (ok[:-1, :-1] | ok[1:, :-1] | ok[:-1, 1:] | ok[1:, 1:]); i = np.arange(H * W).reshape(H, W)
    g = ok.astype(np.float64)          # pull the rim onto a smooth outline, so the grid does not show as teeth
    for _ in range(5): g = np.pad(g, 1, "edge"); g = (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:] + 2 * g[1:-1, 1:-1]) / 6
    gy, gx = np.gradient(g); n2_ = np.maximum(gx ** 2 + gy ** 2, 1e-4); rim_ = near & ((~ok) | (g < .5)); st_ = np.where(rim_, np.clip((.5 - g) / n2_, -9, 9), 0); X, Y = X + np.clip(st_ * gx, -2, 2) * p, Y + np.clip(st_ * gy, -2, 2) * p
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1)[q]
    if not len(f): return None
    v = np.concatenate([np.stack([X, Y, t], -1).reshape(-1, 3), np.stack([X, Y, b], -1).reshape(-1, 3)]); f = np.concatenate([f, f[:, ::-1] + H * W]); u, inv = np.unique(f, return_inverse=True); o = mesh(name, v[u] * .01, inv.reshape(-1, 4)); a = o.data.attributes.new("cortex", "FLOAT", "POINT"); a.data.foreach_set("value", np.concatenate([cort_t.ravel(), cort_b.ravel()])[u].astype(np.float32)); return o
m = bpy.data.materials.new("stone"); m.use_nodes = True; nt = m.node_tree; b_ = nt.nodes["Principled BSDF"]; L = nt.links.new; N = lambda t: nt.nodes.new(t)
tc = N("ShaderNodeTexCoord"); n1 = N("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 9; n1.inputs["Detail"].default_value = 8; n2 = N("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 130; n2.inputs["Detail"].default_value = 3; [L(tc.outputs["Object"], q.inputs[0]) for q in (n1, n2)]
def ramp(src, a, ca, b, cb): r = N("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[1].position = a, b; e[0].color, e[1].color = (*ca, 1), (*cb, 1); L(src, r.inputs[0]); return r.outputs[0]
fresh = ramp(n1.outputs[0], .35, (.030, .030, .031), .70, (.085, .081, .076)); skin = ramp(n1.outputs[0], .30, (.105, .078, .054), .72, (.25, .205, .155)); spk = ramp(n2.outputs[0], .60, (0, 0, 0), .74, (.10, .10, .095)); ad = N("ShaderNodeMix"); ad.data_type = "RGBA"; ad.blend_type = "ADD"; ad.inputs[0].default_value = .8; L(fresh, ad.inputs[6]); L(spk, ad.inputs[7]); at = N("ShaderNodeAttribute"); at.attribute_name = "cortex"; mx = N("ShaderNodeMix"); mx.data_type = "RGBA"; L(at.outputs["Fac"], mx.inputs[0]); L(ad.outputs[2], mx.inputs[6]); L(skin, mx.inputs[7]); L(mx.outputs[2], b_.inputs["Base Color"]); rr = N("ShaderNodeMix"); L(at.outputs["Fac"], rr.inputs[0]); rr.inputs[2].default_value, rr.inputs[3].default_value = .42, .88; L(rr.outputs[0], b_.inputs["Roughness"]); bp = N("ShaderNodeBump"); bp.inputs["Strength"].default_value = .16; bp.inputs["Distance"].default_value = .006; L(n2.outputs[0], bp.inputs["Height"]); L(bp.outputs[0], b_.inputs["Normal"])
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; W.node_tree.nodes["Background"].inputs[0].default_value = (.004, .005, .007, 1); cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, -10.6, .5); cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = 105; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 10.3; cam.data.dof.aperture_fstop = 2.0
def area(loc, e, size, col): l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new("l", l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
key = area((-4.2, -1.6, 4.4), 520, 1.3, (1, .80, .58)); rim = area((4.6, 3.2, 1.6), 420, 1.2, (.55, .74, 1)); low = area((1.5, -4, -3.8), 40, 3, (1, .6, .36))
def ply(f): b = open(f, "rb").read(); h = b.index(b"end_header\n") + 11; t = b[:h].decode(); nv, nf = (int([l for l in t.split("\n") if l.startswith("element " + k)][0].split()[2]) for k in ("vertex", "face")); v = np.frombuffer(b, "<f4", nv * 3, h).reshape(-1, 3).astype(np.float64); f_ = np.frombuffer(b, np.dtype([("n", "u1"), ("i", "<i4", 3)]), nf, h + nv * 12)["i"]; return v, f_
def upright(v):         # lengthways up, the broad side to the camera, thin end on top
    v = v - v.mean(0); _, _, R = np.linalg.svd(v[::7], full_matrices=False); R[2] *= np.sign(np.linalg.det(R)); v = v @ R.T; v -= (v.min(0) + v.max(0)) / 2
    if np.ptp(v[v[:, 0] > np.percentile(v[:, 0], 90), 1]) > np.ptp(v[v[:, 0] < np.percentile(v[:, 0], 10), 1]): v[:, :2] *= -1
    return v
UP = Matrix(((0, 1, 0), (0, 0, -1), (1, 0, 0))).to_4x4()          # x -> up, z (the top face) -> towards the camera
UP = Matrix(((0, -1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
frames = range(int(round(SEC * FPS))); objs = []
if MODE == "making":
    Z = np.load(f"{D}/axe.npz"); TT, BB, P, side = Z["top"], Z["bot"], float(Z["p"]), Z["side"]; K = len(TT); st = json.load(open(f"{D}/strikes.json"))[:K - 1]; ct, cb = Z["ctop"], Z["cbot"]; r = np.random.default_rng(3)
    stage = [relief(f"s{k}", TT[k], BB[k], P, (np.abs(TT[k] - ct) < .05), (np.abs(BB[k] - cb) < .05)) for k in range(K)]; chips = []
    for k in range(1, K):
        t = side[k - 1] == "t"; c = relief(f"c{k}", TT[k - 1], np.where(TT[k - 1] - TT[k] > .25, np.maximum(TT[k], BB[k - 1]), TT[k - 1]), P, (np.abs(TT[k - 1] - ct) < .05), np.zeros_like(ct), .25) if t else relief(f"c{k}", np.where(BB[k] - BB[k - 1] > .25, np.minimum(BB[k], TT[k - 1]), BB[k - 1]), BB[k - 1], P, np.zeros_like(ct), (np.abs(BB[k - 1] - cb) < .05), .25)
        if c is None: chips.append(None); continue
        v = np.empty(len(c.data.vertices) * 3, np.float32); c.data.vertices.foreach_get("co", v); ce = Vector(v.reshape(-1, 3).mean(0)); c.data.transform(Matrix.Translation(-ce)); out = Vector((ce.x * .5, ce.y * 1.3, .9 if t else -.9)).normalized(); chips.append((c, ce, out, Vector(r.normal(0, 1, 3)).normalized(), r.uniform(5, 13)))
    bit = mesh("bit", [(0, 0, .02), (.022, 0, -.01), (-.012, .018, -.01), (-.012, -.018, -.008)], [(0, 1, 2, 2), (0, 2, 3, 3), (0, 3, 1, 1), (1, 3, 2, 2)], False).data; bits = []
    for k, c in enumerate(chips):
        for j in range(16): o = bpy.data.objects.new("b", bit); S.collection.objects.link(o); bits.append((k, o, Vector(r.normal(0, 1, 3)), r.uniform(.25, 1.5), Vector(r.normal(0, .25, 3))))
    for o in stage + [c[0] for c in chips if c]: o.data.materials.append(m)
    bit.materials.append(m); runs = [0] + [k for k in range(1, K - 1) if side[k] != side[k - 1]]
    def turn(t):          # which face is towards us: it is turned over just before the next run
        a = 0.0
        for k in runs[1:]: a += math.pi * sm((t - (st[k] - .36)) / .30)
        return a
    def world(t):
        jolt = sum(math.exp(-(t - s) * 16) * math.sin((t - s) * 60) for s in st if 0 <= t - s < .5); return Matrix.Rotation(math.radians(-16 + 3 * math.sin(t * .5)), 4, "Y") @ Matrix.Rotation(math.radians(-22 + 26 * t / SEC) + turn(t) + .02 * jolt, 4, "Z") @ UP
    def setup(i):
        t = i / FPS; k = sum(s <= t for s in st); M = world(t)
        for j, o in enumerate(stage): o.hide_render = j != k; o.matrix_world = M
        for j, c in enumerate(chips):
            if not c: continue
            u = t - st[j]; c[0].hide_render = not 0 <= u < .9
            if 0 <= u < .9: Q = world(st[j]); v = (Q.to_3x3() @ c[2]) * 3.4 + Vector((0, 0, .6)); c[0].matrix_world = Matrix.Translation(Q @ c[1] + v * u + Vector((0, 0, -13)) * u * u) @ Matrix.Rotation(c[4] * u, 4, c[3]) @ Q.to_3x3().to_4x4()
        for j, o, d, s, p in bits:
            u = t - st[j]; c = chips[j]; o.hide_render = not (c and 0 <= u < .6)
            if c and 0 <= u < .6: Q = world(st[j]); o.matrix_world = Matrix.Translation(Q @ (c[1] + p) + ((Q.to_3x3() @ c[2]) * 3 + d * 1.6) * u * 1.5 + Vector((0, 0, -13)) * u * u) @ Matrix.Rotation(u * 30, 4, d.normalized()) @ Matrix.Scale(s, 4)
        cam.location.y = -11.4 + 1.6 * t / SEC; cam.data.dof.focus_distance = -cam.location.y - .3
else:
    fs = sorted(glob.glob(f"{D}/a/arch/scans/handaxes/*.ply")); fs = [f for f in fs if "593" in f] if MODE == "real" else fs
    for f in fs: v, t = ply(f); v = upright(v); o = mesh("axe", v * .01 * (1.0 if MODE == "real" else 1.0), t); o.data.materials.append(m); objs.append(o)
    if MODE == "real": cam.data.lens = 150; cam.data.dof.aperture_fstop = 1.1
    HOLD = opt("--hold", .5)
    def setup(i):
        t = i / FPS; u = t / SEC
        if MODE == "real": objs[0].matrix_world = Matrix.Rotation(math.radians(-10), 4, "Y") @ Matrix.Rotation(math.radians(-38 + 100 * u), 4, "Z") @ UP; a = math.radians(200 - 95 * u); key.location = (4.6 * math.cos(a), 1.2 - 2.4 * u, 4.6 * math.sin(a) * -1 if False else 3.0 + 1.6 * math.sin(a * .7)); key.rotation_euler = (-key.location).to_track_quat("-Z", "Y").to_euler(); return
        k = min(len(objs) - 1, int(t / HOLD))
        for j, o in enumerate(objs): o.hide_render = j != k; o.matrix_world = Matrix.Rotation(math.radians(-14 + 26 * u), 4, "Z") @ UP
S.render.engine = "CYCLES"; c = S.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.max_bounces = 3; c.diffuse_bounces = 2; c.glossy_bounces = 2; S.render.use_persistent_data = MODE != "making"; S.render.resolution_x, S.render.resolution_y = RW, RW * 9 // 16; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = opt("--ev", .3); S.render.image_settings.file_format = "PNG"; S.render.threads_mode = "FIXED"; S.render.threads = opt("--j", 4); S.render.use_motion_blur = False
os.makedirs(OUT, exist_ok=True); todo = [int(x) for x in ONLY.split(",")] if ONLY else [i for i in frames if i % PART[1] == PART[0]]
for i in todo:
    f = f"{OUT}/{i:04d}.png"
    if os.path.exists(f) and not ONLY: continue
    t0 = time.time(); setup(i); S.render.filepath = f + ".tmp.png"; bpy.ops.render.render(write_still=True); os.rename(f + ".tmp.png", f); print("DONE", i, "%.1f s" % (time.time() - t0), flush=True)
