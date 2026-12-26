"""Two more 3D scenes (Blender Cycles): a footprint on the Moon, and the real floor of the Atlantic with the water gone.

usage: solids.py moon|atlantic OUTDIR [--w 1280] [--spp 24] [--only 0,40]
"""
import bpy, sys, os, math, time, numpy as np
from mathutils import Vector
A = sys.argv; SHOT, OUT = A[1], A[2]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
RW, SPP, FPS, ONLY = opt("--w", 1280), opt("--spp", 24), 8, opt("--only", ""); WORK = os.environ["DOC_WORK"]
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; sm = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1)); lerp = lambda a, b, k: a + (b - a) * k
def noise(shape, seed, lo, hi, p=1.8):
    r = np.random.default_rng(seed); h, w = shape; fy, fx = np.meshgrid(np.fft.fftfreq(h) * h, np.fft.rfftfreq(w) * w, indexing="ij"); k = np.hypot(fy, fx); a = np.where(k > 0, np.maximum(k, lo) ** -p, 0) * np.exp(-(k / hi) ** 4) * (1 - np.exp(-(k / (.6 * lo)) ** 4)); x = np.fft.irfft2((r.normal(size=k.shape) + 1j * r.normal(size=k.shape)) * a, s=shape); return x / x.std()
def grid(z, sx, sy, name="g"):
    h, w = z.shape; x, y = np.meshgrid(np.linspace(-sx / 2, sx / 2, w), np.linspace(-sy / 2, sy / 2, h)); me = bpy.data.meshes.new(name); n = h * w; me.vertices.add(n); me.vertices.foreach_set("co", np.stack([x, y, z], -1).astype(np.float32).ravel()); i = np.arange(n).reshape(h, w); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); me.loops.add(q.size); me.loops.foreach_set("vertex_index", q.astype(np.int32).ravel()); me.polygons.add(len(q)); me.polygons.foreach_set("loop_start", np.arange(0, q.size, 4, dtype=np.int32)); me.polygons.foreach_set("loop_total", np.full(len(q), 4, np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(q), bool)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def colours(o, c, name="Col"): a = o.data.color_attributes.new(name, "FLOAT_COLOR", "POINT") if name not in o.data.color_attributes else o.data.color_attributes[name]; a.data.foreach_set("color", np.concatenate([c, np.ones((*c.shape[:-1], 1))], -1).astype(np.float32).ravel())
def mat(rough=.95, attr=True, col=(.5, .5, .5), emit=0.0):
    m = bpy.data.materials.new("m"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .15; b.inputs["Base Color"].default_value = (*col, 1)
    if attr: v = m.node_tree.nodes.new("ShaderNodeVertexColor"); v.layer_name = "Col"; m.node_tree.links.new(v.outputs[0], b.inputs["Base Color"])
    if emit: b.inputs["Emission Color"].default_value = (*col, 1); b.inputs["Emission Strength"].default_value = emit
    return m
def sun(d, e, ang=.5, col=(1, 1, 1)): l = bpy.data.lights.new("sun", "SUN"); l.energy = e; l.angle = math.radians(ang); l.color = col; o = bpy.data.objects.new("sun", l); S.collection.objects.link(o); o.rotation_euler = (-Vector(d)).to_track_quat("-Z", "Y").to_euler(); return o
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes["Background"]; cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); S.camera = cam; cam.data.clip_end = 500
def aim(p, t, lens): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = lens

if SHOT == "moon":
    SEC = 8.0; n = 900; sx = sy = 9.0; Y, X = np.meshgrid(np.linspace(-sy / 2, sy / 2, n), np.linspace(-sx / 2, sx / 2, n), indexing="ij"); und = noise((n, n), 3, 2, 14, 1.9) * .040; fine = noise((n, n), 4, 26, 440, 1.0) * .0036 + noise((n, n), 41, 8, 90, 1.5) * .006; r = np.random.default_rng(5); cr = np.zeros((n, n))
    for _ in range(260): x, y, q = r.uniform(-4.4, 4.4), r.uniform(-4.4, 4.4), .03 + .20 * r.random() ** 5; d = np.hypot(X - x, Y - y) / q; cr += np.where(d < 2.2, q * (-.22 * np.exp(-(d / .75) ** 2) + .10 * np.exp(-((d - 1.05) / .28) ** 2)), 0)
    a = math.radians(-24); u, v = (X - .15) * math.cos(a) + (Y + 1.5) * math.sin(a), -(X - .15) * math.sin(a) + (Y + 1.5) * math.cos(a)           # sole: v along the foot, length about 1.6
    wd = .27 + .055 * np.sin((v + .25) * 2.6) - .03 * np.exp(-((v + .15) / .16) ** 2); L_ = .82; sdf = np.maximum(np.abs(u) - wd * np.sqrt(np.clip(1 - np.clip((np.abs(v) - .46) / (L_ - .46), 0, 1) ** 2, 0, 1)), np.abs(v) - L_); tread = .5 + .5 * np.sin(v * 2 * math.pi / .128)
    def ground(age):       # age 0: just made; 1: a million years of dust
        e = .012 + .05 * age; ins = sm(-sdf / e); t = np.clip((tread - .5) * lerp(2.6, 1.2, age) + .5, 0, 1); rim = np.exp(-((sdf - .03) / (.045 + .04 * age)) ** 2) * (sdf > -.02) * (.035 - .014 * age); return und + cr * (1 - .25 * age) + fine * (1 - ins * .96) + rim - ins * (.075 - .030 * age) + ins * t * (.036 - .021 * age)
    g = grid(ground(0), sx, sy); g.data.materials.append(mat()); base = .20 + .025 * noise((n, n), 8, 3, 60, 1.4); colours(g, np.repeat(np.clip(base, .1, .32)[..., None], 3, 2) * np.array([1, .975, .94])); rk = mat(attr=False, col=(.20, .195, .185))
    for i in range(70):
        x, y, q = r.uniform(-4.2, 4.2), r.uniform(-4.2, 4.4), .015 + .10 * r.random() ** 6
        if abs(x) < .8 and -2.6 < y < -.4: continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=q); o = bpy.context.object; s_ = r.normal(0, 1, 3)
        for p in o.data.vertices: p.co *= 1 + .22 * math.sin(p.co.x / q * 2.1 + s_[0] * 4) * math.cos(p.co.y / q * 1.7 + s_[1] * 4) + .06 * math.sin(p.co.z / q * 7 + s_[2])
        o.scale.z = .7; o.location = (x, y, ground(0)[int((y + 4.5) / 9 * (n - 1)), int((x + 4.5) / 9 * (n - 1))] + q * .25); o.data.materials.append(rk); [setattr(f, "use_smooth", True) for f in o.data.polygons]
    far = grid(noise((200, 400), 14, 2, 30, 1.7) * .34 + noise((200, 400), 16, 14, 190, 1.2) * .045 - .25 + 2.2 * np.exp(-(((np.linspace(-1, 1, 200)[:, None] - .55) / .16) ** 2)) * (.5 + .5 * np.abs(noise((200, 400), 15, 2, 9, 1.8))) * .35, 110, 60, "far"); far.location = (0, 34, -.7); far.data.materials.append(mat(attr=False, col=(.19, .185, .175)))
    im = bpy.data.images.load(f"{WORK}/tex/earth_day.jpg"); em = bpy.data.materials.new("earth"); em.use_nodes = True; nt = em.node_tree; tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = im; nt.links.new(tx.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"]); nt.nodes["Principled BSDF"].inputs["Roughness"].default_value = .7
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=2.6); ea = bpy.context.object; ea.location = (17.5, 74, 14.0); ea.rotation_euler = (.3, .2, 2.2); ea.data.materials.append(em); [setattr(f, "use_smooth", True) for f in ea.data.polygons]
    sun((-.72, .74, .40), 9.5, .5); bg.inputs[1].default_value = .0; bg.inputs[0].default_value = (1, 1, 1, 1); f_ = bpy.data.lights.new("f", "AREA"); f_.energy = 34; f_.size = 8; fo = bpy.data.objects.new("f", f_); S.collection.objects.link(fo); fo.location = (5, -3, 5); fo.rotation_euler = (Vector((0, 0, 0)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    def step(k): g.data.vertices.foreach_set("co", np.stack([X, Y, ground(sm((k - .15) / .6))], -1).astype(np.float32).ravel()); g.data.update(); e = float(sm((k - .10) / .9)); aim((lerp(.05, -.35, e), lerp(-3.5, -4.7, e), lerp(2.35, 1.45, e)), (lerp(.18, .95, e), lerp(-1.35, 3.2, e), lerp(-.05, 1.12, e)), lerp(34, 28, e))
else:
    from scipy.io import netcdf_file
    SEC = 10.0; nc = netcdf_file(f"{WORK}/geo/atl.nc", "r", mmap=False); a = np.array(nc.variables["altitude"][:], np.float32); la = np.array(nc.variables["latitude"][:]); lo = np.array(nc.variables["longitude"][:]); a = a if la[0] < la[-1] else a[::-1]; a = a[: a.shape[0] // 2 * 2, : a.shape[1] // 2 * 2]; a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; h, w = a.shape; sx, sy = 40 * math.cos(math.radians(33)) * .5, 30 * .5
    import cv2
    a = cv2.GaussianBlur(a, (0, 0), 1.5); a = np.clip(a, -7000, 600); EX = .080 / 1000; lev = -4650 + 90 * noise((h, w), 9, 2, 6, 1.6); dry = a + noise((h, w), 6, 40, 460, 1.2) * 16 * np.clip((a + 5200) / 1200, .2, 1.4); depth = lev - dry; z0 = np.where(depth > 0, lev - 40 * np.tanh(depth / 400) + 1.2 * noise((h, w), 10, 60, 460, .9), dry); z = z0 * EX; g = grid(z, sx, sy); g.data.materials.append(mat(.9)); gx, gy = np.gradient(z, sx / w); sl = np.hypot(gx, gy); d = -a / 1000
    rock = np.stack([np.interp(d, [-1, 0, 1.6, 3.2, 4.8], c) for c in ([.36, .33, .20, .120, .085], [.29, .25, .145, .092, .068], [.20, .17, .108, .075, .060])], -1) * (1 + .16 * noise((h, w), 7, 8, 200, 1.3))[..., None]; salt = np.maximum(sm((depth + 45) / 90), .55 * sm((d - 3.4) / .9) * sm((.09 - sl) / .06)); c = rock * (1 - salt[..., None]) + np.array([.82, .775, .71]) * salt[..., None]; colours(g, np.clip(c, .01, 1))
    sun((-1, .35, .30), 5.6, 1.0, (1, .82, .62)); bg.inputs[0].default_value = (.62, .52, .44, 1); bg.inputs[1].default_value = .30; vol = bpy.data.materials.new("air"); vol.use_nodes = True; nt = vol.node_tree; nt.nodes.clear()
    S.view_layers[0].use_pass_mist = True; W.mist_settings.start = 3; W.mist_settings.depth = 15; W.mist_settings.falloff = "LINEAR"; S.use_nodes = True; ct = S.node_tree; ct.nodes.clear(); rl = ct.nodes.new("CompositorNodeRLayers"); mx = ct.nodes.new("CompositorNodeMixRGB"); mx.inputs[2].default_value = (.62, .46, .33, 1); mm = ct.nodes.new("CompositorNodeMath"); mm.operation = "MULTIPLY"; mm.inputs[1].default_value = .92; ct.links.new(rl.outputs["Mist"], mm.inputs[0]); ct.links.new(mm.outputs[0], mx.inputs[0]); ct.links.new(rl.outputs["Image"], mx.inputs[1]); co = ct.nodes.new("CompositorNodeComposite"); ct.links.new(mx.outputs[0], co.inputs[0])
    at = lambda x, y: float(z[int(np.clip((y / sy + .5) * (h - 1), 0, h - 1)), int(np.clip((x / sx + .5) * (w - 1), 0, w - 1))])
    def step(k): e = .80 * float(sm(k)); x, y = lerp(3.6, .55, e), lerp(-7.6, -2.6, e); aim((x, y, max(lerp(2.6, -.12, e ** .8), at(x, y) + .16)), (lerp(-1.4, -3.4, e), lerp(-.2, 2.8, e), lerp(-.5, -.17, e)), lerp(30, 38, e))

C = S.cycles; S.render.engine = "CYCLES"; C.samples = SPP; C.use_adaptive_sampling = True; C.adaptive_threshold = .03; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.max_bounces = 3; S.render.use_persistent_data = SHOT != "moon"; S.render.resolution_x = RW; S.render.resolution_y = RW * 9 // 16; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.render.image_settings.file_format = "PNG"; S.render.threads_mode = "FIXED"; S.render.threads = opt("--threads", 4); os.makedirs(OUT, exist_ok=True)
for i in ([int(x) for x in ONLY.split(",")] if ONLY else range(int(SEC * FPS) + 1)):
    f = f"{OUT}/{i:04d}.png"
    if os.path.exists(f): continue
    q = time.time(); step(i / (SEC * FPS)); S.render.filepath = f + ".tmp.png"; bpy.ops.render.render(write_still=True); os.replace(f + ".tmp.png", f); print("FRAME", SHOT, i, round(time.time() - q, 1), "s", flush=True)
