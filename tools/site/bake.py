"""Light of the works. usage: bake.py site.pkl OUT parts quality   parts: ao g0map g1map g0v g1v vol
Direct sunlight is left out (the page computes it with a shadow map); what it bounces is in. Group 0 = sky, sun bounce and the lamps that are always on; group 1 = lamps behind the main switch."""
import sys, os, pickle, time, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as E, bpy, plan as P, atlas
from kit import *
pk, OUT, PARTS, Q = sys.argv[1], sys.argv[2], sys.argv[3].split(","), float(sys.argv[4]); os.makedirs(OUT, exist_ok=True); S = pickle.load(open(pk, "rb")); sc = E.reset(); cy = sc.cycles; cy.max_bounces = 9; cy.diffuse_bounces = 8; t0 = time.time(); N = int(os.environ.get("LM", 1536)); out = {}
O = E.load(S, sc); V = {k: o for k, o in O.items() if k[0] in ("prop", "dyn")}
# surfaces: one object, one page
for k in [k for k in O if k[0] == "ch"]: bpy.data.objects.remove(O.pop(k))
ms = [c.m for c in S.charts]; off = np.cumsum([0] + [len(m.v) for m in ms]); uvp = np.vstack([np.stack(atlas.uv(c, c.m.uv[:, 0], c.m.uv[:, 1]), 1) for c in S.charts]); uvp[:, 1] = 1 - uvp[:, 1]
def pmat(t): a = E.vcol(t); return E.diff(t, a)
PM = E.shader("page", pmat); node = PM.node_tree.nodes.new("ShaderNodeTexImage"); pg = E.obj(sc, "page", np.vstack([m.v for m in ms]), np.vstack([m.f + off[i] for i, m in enumerate(ms)]), PM, np.vstack([m.n for m in ms]), uvp, np.vstack([E.albedo(S, m) for m in ms]))
def ghost(o): o.visible_diffuse = o.visible_shadow = o.visible_glossy = o.visible_transmission = False
VC = bpy.data.materials["vc"]
for z in sorted({z for z, _ in S.decs}): m = join([q for a, q in S.decs if a == z]); V["dec", z] = E.obj(sc, "dec" + z, m.v, m.f, VC, m.n, None, np.full((len(m.v), 3), .4)); ghost(V["dec", z])
def grids():
    G = {}
    for z, (x0, y0, x1, y1, z0, z1) in P.ZONES.items():
        st = dict(hall=(.6, .6, .62), yard=(1., 1., 1.25), corr=(.35, .35, .38)).get(z, (.5, .5, .45)); z1 = min(z1, 5.) if z == "yard" else z1; lo, hi = np.array([x0 + .07, y0 + .07, z0 + .04]), np.array([x1 - .07, y1 - .07, z1 - .07]); G[z] = (tuple(int(round((hi[i] - lo[i]) / st[i])) + 1 for i in range(3)), lo, hi)
    return G
def volume():
    vv, nn, e = [], [], .0012
    for z, (g, lo, hi) in grids().items():
        X = np.stack(np.meshgrid(*[np.linspace(lo[i], hi[i], g[i]) for i in range(3)], indexing="ij"), -1).reshape(-1, 3); a_, b_ = [], []
        for ax in range(3):
            for s in (1, -1): d = np.zeros(3); d[ax] = s; a, b = np.roll(np.eye(3)[ax], 1), np.roll(np.eye(3)[ax], 2); a, b = (a, b) if s > 0 else (b, a); a_.append(np.stack([X + d * e + q * e for q in (a - .5 * b, -.5 * a + b, -.5 * a - .5 * b)], 1)); b_.append(np.tile(d, (len(X), 3, 1)))
        vv.append(np.stack(a_, 1).reshape(-1, 3)); nn.append(np.stack(b_, 1).reshape(-1, 3))
    return np.vstack(vv), np.vstack(nn)
if "vol" in PARTS: v, n = volume(); V["vol", 0] = E.obj(sc, "vol", v, np.arange(len(v)).reshape(-1, 3), VC, n, None, np.full((len(v), 3), .4)); ghost(V["vol", 0])
bk = sc.render.bake; bk.margin = 4; bk.margin_type = "EXTEND"; bk.use_clear = True
def sel(o):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def vert(key, typ, pf, spp):
    o = V[key]; sel(o); a = o.data.color_attributes.get("bk") or o.data.color_attributes.new("bk", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a; cy.samples = max(1, int(spp)); bpy.ops.object.bake(type=typ, target="VERTEX_COLORS", **(dict(pass_filter=pf) if pf else {})); x = np.empty(len(o.data.vertices) * 4, np.float32); o.data.color_attributes["bk"].data.foreach_get("color", x); return x.reshape(-1, 4)[:, :3].astype(np.float16)
def lights(g, sun, sky=True):
    for k, o in O.items():
        if k[0] == "lamp": l = S.lamps[k[1]]; next(n for n in o[1].node_tree.nodes if n.type == "EMISSION").inputs[1].default_value = l["e"] if l["g"] == g else 0.
    O["sun", 0].data.energy = E.SUNE if g == 0 and sun else 0.; O["sun", 0].hide_render = not (g == 0 and sun); sc.world.node_tree.nodes["Background"].inputs[1].default_value = 1. if g == 0 else 0.
def oidn(im, W, H):
    sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); a = t.nodes.new("CompositorNodeImage"); a.image = im; d = t.nodes.new("CompositorNodeDenoise"); d.use_hdr = True; c = t.nodes.new("CompositorNodeComposite"); t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], c.inputs[0]); r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.image_settings.color_mode = "RGB"; r.filepath = f"{OUT}/_dn.exr"
    if not sc.camera: co = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(co); sc.camera = co
    bpy.ops.render.render(write_still=True); q = bpy.data.images.load(f"{OUT}/_dn.exr", check_existing=False); x = np.empty(W * H * 4, np.float32); q.pixels.foreach_get(x); bpy.data.images.remove(q); sc.use_nodes = False; return x.reshape(H, W, 4)[..., :3]
say = lambda *a: print(*a, round(time.time() - t0), flush=True)
def save(n, d): pickle.dump(d, open(f"{OUT}/{n}.pkl", "wb"), protocol=4); say("saved", n)
say("scene")
for p in PARTS:
    if os.path.exists(f"{OUT}/{p}.pkl"): say("have", p); continue
    r = {}
    if p == "ao": sc.world.light_settings.distance = .30; r = {k: vert(k, "AO", None, 20 * Q)[:, 0] for k in V if k[0] in ("prop", "dyn")}
    elif p == "vol": 
        for g in (0, 1): lights(g, False); a = vert(("vol", 0), "DIFFUSE", {"DIRECT"}, 160 * Q); lights(g, True); r[g] = a + vert(("vol", 0), "DIFFUSE", {"INDIRECT"}, 200 * Q); say("vol", g)
        r["grid"] = grids()
    elif p[2:] == "map":
        g = int(p[1])
        for nm, spp in (("DIRECT", 44), ("INDIRECT", 64)):
            lights(g, nm == "INDIRECT"); im = bpy.data.images.new("lm" + nm, N, N, float_buffer=True); im.colorspace_settings.name = "Non-Color"; node.image = im; PM.node_tree.nodes.active = node; sel(pg); cy.samples = max(1, int(spp * Q)); bpy.ops.object.bake(type="DIFFUSE", pass_filter={nm}); im.pack(); r[nm[:3].lower()] = oidn(im, N, N)[::-1].astype(np.float16); say(p, nm)
    elif p[2:] == "v":
        g = int(p[1])
        for nm, spp in (("DIRECT", 18), ("INDIRECT", 26)):
            lights(g, nm == "INDIRECT")
            for k in [k for k in V if k[0] != "vol"]: r[k, nm[:3].lower()] = vert(k, "DIFFUSE", {nm}, spp * Q)
            say(p, nm)
    save(p, r)
