"""The works as a Blender scene: used for the light bake and for quick looks."""
import sys, os, pickle, math, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import *
import mats, plan
SRC = os.environ["SITE_SRC"]; SKYE, SUNE = 4.0, 13.0     # horizontal irradiance of the sky, normal irradiance of the sun
COL = np.array([np.clip(mats.colour(n), .01, .85) for n in MAT])
def sky(w=1024):
    """the panorama turned so that its sun stands where ours does; returns (h, w, 3) without the sun disc"""
    f = f"{SRC}/sky{w}.npy"
    if os.path.exists(f): return np.load(f)
    os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"; im = cv2.imread(f"{SRC}/src/hdri/abandoned_tank_farm_02.hdr", cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32); H, W = im.shape[:2]; u = -math.atan2(plan.SUN[1], plan.SUN[0]) / TAU + .5; im = np.roll(im, int(round((u - 2457 / 4096) * W)), 1); y, x = np.mgrid[0:H, 0:W]; sx, sy = u * W, 638; d = np.hypot((x - sx) * math.cos(math.radians(34)), y - sy); lum = im @ [.3, .5, .2]; cap = np.median(lum[(d > 60) & (d < 90)]) * 1.3; k = np.where((d < 75) & (lum > cap), cap / np.maximum(lum, 1e-6), 1); im *= k[..., None]; im = np.minimum(im, 6)
    v = (.5 - (np.arange(H) + .5) / H) * math.pi; dw = (math.pi / H) * (TAU / W) * np.cos(v); E = (im[:H // 2] * (np.sin(v) * dw)[:H // 2, None, None]).sum((0, 1)); im *= SKYE / (E @ [.3, .5, .2]); im = cv2.resize(im, (w, w // 2), interpolation=cv2.INTER_AREA); np.save(f, im); print("sky", E, im.max()); return im
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; cy = sc.cycles; cy.device = "CPU"; cy.max_bounces = 10; cy.diffuse_bounces = 9; cy.glossy_bounces = 1; cy.transparent_max_bounces = 24; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 10; cy.use_light_tree = True; cy.use_adaptive_sampling = False; sc.render.threads_mode = "AUTO"
    wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; t = wd.node_tree; im = sky(1024)[::-1]; i = bpy.data.images.new("sky", 1024, 512, float_buffer=True); i.colorspace_settings.name = "Non-Color"; i.pixels.foreach_set(np.dstack([im, np.ones(im.shape[:2], np.float32)]).astype(np.float32).ravel()); i.pack(); e = t.nodes.new("ShaderNodeTexEnvironment"); e.image = i; t.links.new(e.outputs[0], t.nodes["Background"].inputs[0]); wd.cycles.sampling_method = "MANUAL"; wd.cycles.sample_map_resolution = 512
    return sc
def obj(sc, name, v, f, mat, n=None, uv=None, alb=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat)
    if n is not None: me.normals_split_custom_set_from_vertices(np.asarray(n, np.float32).tolist())
    if uv is not None: l = me.uv_layers.new(name="a"); l.data.foreach_set("uv", uv[f.ravel()].astype(np.float32).ravel())
    if alb is not None: a = me.color_attributes.new("alb", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[alb, np.ones(len(v))].astype(np.float32).ravel())
    return o
def shader(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(build(t), o.inputs[0]); return m
def diff(t, col): d = t.nodes.new("ShaderNodeBsdfDiffuse"); t.links.new(col, d.inputs[0]) if not isinstance(col, tuple) else d.inputs[0].__setattr__("default_value", (*col, 1)); return d.outputs[0]
def vcol(t): a = t.nodes.new("ShaderNodeAttribute"); a.attribute_name = "alb"; return a.outputs["Color"]
def mixs(t, fac, a, b): m = t.nodes.new("ShaderNodeMixShader"); t.links.new(fac, m.inputs[0]) if not isinstance(fac, float) else m.inputs[0].__setattr__("default_value", fac); t.links.new(a, m.inputs[1]); t.links.new(b, m.inputs[2]); return m.outputs[0]
def transp(t, c=(1, 1, 1)): n = t.nodes.new("ShaderNodeBsdfTransparent"); n.inputs[0].default_value = (*c, 1); return n.outputs[0]
def tex(t, img, alpha=False): n = t.nodes.new("ShaderNodeTexImage"); n.image = img; return n
def emis(c, e):
    def f(t): n = t.nodes.new("ShaderNodeEmission"); n.inputs[0].default_value = (*c, 1); n.inputs[1].default_value = e; return n.outputs[0]
    return f
_im = {}
def cellimg(c, lod=256):   # albedo of a scanned material, small, linear
    if c["c"] is None: return np.full((lod, lod, 3), .3, np.float32)
    if c["c"] not in _im: a = cv2.imread(c["c"], cv2.IMREAD_UNCHANGED); a = a[..., :3][..., ::-1]; _im[c["c"]] = (cv2.resize(a, (lod, lod), interpolation=cv2.INTER_AREA).astype(np.float32) / 255) ** 2.2
    return _im[c["c"]]
def albedo(S, m):
    """per-vertex base colour as bounced light sees it"""
    a = COL[m.mat].copy(); L = [*S.cellsrc.values()]
    for q in (MAT["model"], MAT["leafm"]):
        s_ = m.mat == q
        if not s_.any(): continue
        ids = np.round(m.rnd[s_, 0]).astype(int); uv = m.uv[s_]; out = np.zeros((s_.sum(), 3))
        for i in np.unique(ids): k = ids == i; im = cellimg(L[i]); u = uv[k] % 1; out[k] = im[np.clip(((1 - u[:, 1]) * 256).astype(int), 0, 255), np.clip((u[:, 0] * 256).astype(int), 0, 255)]
        a[s_] = np.clip(out, .01, .85)
    return a
def leafmats(S, sc):
    """alpha-tested foliage, one material per scanned texture"""
    out = {}
    for i, c in enumerate(S.cellsrc.values()):
        def f(t, c=c):
            im = bpy.data.images.load(c["c"], check_existing=True); n = tex(t, im); v_ = t.nodes.new("ShaderNodeValue"); v_.outputs[0].default_value = 1.; al = v_.outputs[0]
            if c["alpha"]: al_ = tex(t, bpy.data.images.load(c["alpha"], check_existing=True)); al = al_.outputs[0]
            d = diff(t, n.outputs[0]); tr = t.nodes.new("ShaderNodeBsdfTranslucent"); t.links.new(n.outputs[0], tr.inputs[0]); return mixs(t, al, transp(t), mixs(t, .35, d, tr.outputs[0]))
        out[i] = f
    return out
def load(S, sc, lm=False, lamps=(0, 1)):
    """returns {key: object}; charts are separate so that light maps can be baked"""
    O = {}; VC = shader("vc", lambda t: diff(t, vcol(t)))
    for i, c in enumerate(S.charts): O["ch", i] = obj(sc, f"ch{i}", c.m.v, c.m.f, VC, c.m.n, None, albedo(S, c.m))
    for z, ms in S.props.items(): m = join(ms); O["prop", z] = obj(sc, z, m.v, m.f, VC, m.n, None, albedo(S, m)); O["prop", z]["n"] = len(m.v)
    for n, d in S.dyn.items(): m = d["m"]; R, p = pose(d); O["dyn", n] = obj(sc, n, m.v @ R.T + p, m.f, VC, m.n @ R.T, None, albedo(S, m))
    zs = sorted({z for z, _ in S.leaf}); LF = leafmats(S, sc); mt = {}
    for z in zs:
        m = join([q for a, q in S.leaf if a == z]); id_ = np.round(m.rnd[m.f[:, 0], 0]).astype(int)
        for i in np.unique(id_): f = m.f[id_ == i]; u = np.unique(f); mp = np.zeros(len(m.v), int); mp[u] = np.arange(len(u)); mt.setdefault(i, None) or mt.__setitem__(i, shader(f"lf{i}", LF[i])); obj(sc, f"lf{z}{i}", m.v[u], mp[f], mt[i], m.n[u], np.c_[m.uv[u, 0], 1 - m.uv[u, 1]])
    for z in sorted({z for z, _ in S.glass}):
        m = join([q for a, q in S.glass if a == z]); dirty = shader("gl" + z, lambda t: mixs(t, .30, transp(t, (.80, .86, .82)), mixs(t, .5, diff(t, (.42, .40, .33)), (lambda n: (n.inputs[0].__setattr__("default_value", (.55, .54, .46, 1)), n.outputs[0])[1])(t.nodes.new("ShaderNodeBsdfTranslucent"))))); O["glass", z] = obj(sc, "gl" + z, m.v, m.f, dirty, m.n)
    grp = shader("grp", lambda t: mixs(t, .5, transp(t, (.55, .60, .48)), (lambda n: (n.inputs[0].__setattr__("default_value", (.60, .62, .48, 1)), n.outputs[0])[1])(t.nodes.new("ShaderNodeBsdfTranslucent"))))
    if getattr(S, "sky", None): m = join(S.sky + getattr(S, "skyc", [])); O["sky", 0] = obj(sc, "grp", m.v, m.f, grp, m.n)
    for i, l in enumerate(S.lamps):
        m = join(l["tubes"]); on = l["g"] in lamps; mm = shader(l["name"], emis(l["c"], l["e"] if on else 0.)); o = obj(sc, l["name"], m.v, m.f, mm); O["lamp", i] = (o, mm)
    s = bpy.data.lights.new("sun", "SUN"); s.energy = SUNE; s.color = (1., .90, .74); s.angle = .0093; o = bpy.data.objects.new("sun", s); sc.collection.objects.link(o); import mathutils; o.rotation_euler = mathutils.Vector(plan.SUN).to_track_quat("Z", "Y").to_euler(); O["sun", 0] = o; return O
from scene_pose import pose
