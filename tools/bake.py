"""Cycles bakes: light maps for flat panels, per-vertex light for objects, an ambient-cube volume for moving things.
usage: bake.py BUILD.pkl WALLS_DIR OUT_DIR quality   -- each light group is stored separately (group 1 = the dying tube)"""
import sys, os, pickle, numpy as np, time, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, layout as L, materials
from meshlib import MAT, rot, grid
pk, WALLS, OUT, Q = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]); os.makedirs(OUT, exist_ok=True); B = pickle.load(open(pk, "rb"))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; cy = sc.cycles; cy.device = "CPU"; sc.render.threads_mode = "AUTO"
cy.max_bounces = 8; cy.diffuse_bounces = 7; cy.glossy_bounces = 2; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 6; cy.use_light_tree = True; cy.blur_glossy = 1; cy.use_adaptive_sampling = False
wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)
COL = np.array([materials.T[n]["c"] for n in MAT]); LAYAVG = dict(planks=.09, rustA=.12, galv=.5, stone=.8, paper=.9, wood=1., plaster=.55, mortar=.5, crumble=.45, star=.55, rustpaint=1., chips=1., card=.5, brushed=.8, grit=.75)
for n, i in MAT.items():
    ly = materials.T[n]["layer"]; COL[i] = COL[i] * (LAYAVG.get(materials.LAYERS[ly], 1) if ly >= 0 else 1)
COL = np.clip(COL, .01, .85); LIGHT = {0: (1., .97, .86, 105), 1: (.93, .97, 1., 85), 2: (.95, 1., .78, 80), 3: (1., .83, .40, 105), 4: (1., .93, .80, 95), 5: (.90, 1., .86, 100)}
def obj(name, v, f, mats):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", np.asarray(v, np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for m in mats: me.materials.append(m)
    return o
def normals(o, n): o.data.normals_split_custom_set_from_vertices(np.asarray(n, np.float32).tolist())
def mat_vcol():
    m = bpy.data.materials.new("vc"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a = t.nodes.new("ShaderNodeAttribute"); a.attribute_name = "alb"; d = t.nodes.new("ShaderNodeBsdfDiffuse"); o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(a.outputs["Color"], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); return m
def mat_img(img, uv):
    m = bpy.data.materials.new("pg"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a = t.nodes.new("ShaderNodeTexImage"); a.image = img; d = t.nodes.new("ShaderNodeBsdfDiffuse"); o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(a.outputs["Color"], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); b = t.nodes.new("ShaderNodeTexImage"); return m, b
VC = mat_vcol(); em = []
# ---- lights
for i, (n, *_r) in enumerate(L.TUBES):
    T = B["tubes"][n]; m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new("ShaderNodeEmission"); o = t.nodes.new("ShaderNodeOutputMaterial"); t.links.new(e.outputs[0], o.inputs[0]); r, g, b, s = LIGHT[i]; e.inputs[0].default_value = (r, g, b, 1); e.inputs[1].default_value = s; em.append((L.TUBES[i][4], e, s)); ob = obj(n, T["v"], T["f"], [m]); ob.visible_glossy = False
# ---- panel proxies: flat, lit through the atlas
def quads(name):
    p = L.BY[name]; w, h = p["w"], p["h"]
    if name in ("PF", "PI"):
        H = sorted([((L.RY - b, L.RY - a) if name == "PF" else (a - 2, b - 2)) for a, b in L.DOORS]); r = [0] + [x for q in H for x in q] + [w]; return [(r[i], 0, r[i+1], h) for i in range(0, len(r), 2)]
    if name == "F": a, b = L.RX - L.ENTR[1], L.RX - L.ENTR[0]; return [(0, 0, a, h), (b, 0, w, h), (a, L.ENTR[2], b, h)]
    return [(0, 0, w, h)]
import room
ang = {f"door{i}": B["dyn"][f"door{i}"]["angle"] for i in range(3)}; Rz = lambda a: rot((0, 0, 1), a)
def door_xf(k): d = B["dyn"][k]; return Rz(ang[k]), np.array(d["p"])
pages = {}
for n in L.BY:
    if n[0] == "D" and n[1].isdigit():
        i = int(n[1]) - 1; pg, me = B["doors"][f"door{i}", n]; R, t = door_xf(f"door{i}"); pages.setdefault(pg, []).append((me["v"] @ R.T + t + (me["n"] @ R.T) * .0004, me["f"], me["uv"])); continue
    P = room.Panel(n)
    for q in quads(n):
        nx, ny = max(2, int((q[2]-q[0]) / .5) + 1), max(2, int((q[3]-q[1]) / .5) + 1); u, v = np.meshgrid(np.linspace(q[0], q[2], nx), np.linspace(q[1], q[3], ny))
        X = P.o + np.outer(u.ravel(), P.u) + np.outer(v.ravel(), P.v) + P.n * (.0105 if n == "ED" else .0); pages.setdefault(P.page, []).append((X, grid(nx, ny), P.atlas(u.ravel(), v.ravel())))
pages[4] = [(np.array([(0, 0, 0), (L.RX, 0, 0), (L.RX, L.RY, 0), (0, L.RY, 0.)]), np.array([[0, 1, 2], [0, 2, 3]]), np.array([(0, 0), (1, 0), (1, 1), (0, 1.)]))]
SZ = {0: (1536, 768), 1: (1536, 768), 2: (1536, 768), 3: (1536, 768), 4: (1280, 1536)}; k = 1. if Q >= .3 else .5; SZ = {a: (int(b*k), int(c*k)) for a, (b, c) in SZ.items()}
def composite(pg):
    """average colour seen by bounced light: base material + grime + paint"""
    W, H = (1024, 512) if pg < 4 else (512, 640); im = np.full((H, W, 3), .5, np.float32); chunks = [B["pages"][pg]] + [m for (_, (p, m)) in [(k, v) for k, v in B["doors"].items()] if p == pg]
    for c in chunks:
        P = (np.c_[c["uv"][:, 0] * W, (1 - c["uv"][:, 1]) * H] * 16).astype(np.int32); cl = COL[c["mat"]]; big = np.argsort(c["mat"][c["f"][:, 0]] != MAT["grout"], kind="stable")
        for t in c["f"][big]: cv2.fillConvexPoly(im, P[t], tuple(cl[t[0]].tolist()), 4 and cv2.LINE_8, 4)
    if pg < 4:
        for n, a in L.ATLAS.items():
            if a["page"] != pg: continue
            p = np.load(f"{WALLS}/{n}_paint.npy").astype(np.float32) / 255; g = np.load(f"{WALLS}/{n}_grime.npy").astype(np.float32) / 255
            if a["rot"]: p, g = np.rot90(p, 1), np.rot90(g, 1)
            s = W / L.PAGE_W; w, h = int(round(p.shape[1]*s)), int(round(p.shape[0]*s)); p, g = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA), cv2.resize(g, (w, h), interpolation=cv2.INTER_AREA); x, y = int(a["x"]*s), H - int(a["y"]*s) - h; r = im[y:y+h, x:x+w]; p, g = p[:r.shape[0], :r.shape[1]], g[:r.shape[0], :r.shape[1]]; r[:] = (r * (1 - p[..., 3:]) + p[..., :3] ** 2.2 * p[..., 3:]) * (1 - .7 * g[..., :1]) * (1 - g[..., 1:2] * np.array([.1, .3, .6]))
    else: im *= .72
    i = bpy.data.images.new(f"alb{pg}", W, H, float_buffer=True); i.colorspace_settings.name = "Non-Color"; i.pixels.foreach_set(np.dstack([im[::-1], np.ones((H, W), np.float32)]).astype(np.float32).ravel()); i.pack(); return i
PG = {}
for pg, ps in pages.items():
    o_ = 0; V, F, U = [], [], []
    for v, f, u in ps: V.append(v); F.append(f + o_); U.append(u); o_ += len(v)
    V, F, U = np.vstack(V), np.vstack(F), np.vstack(U); m, node = mat_img(composite(pg), None); o = obj(f"page{pg}", V, F, [m]); l = o.data.uv_layers.new(name="a"); l.data.foreach_set("uv", U[F.ravel()].astype(np.float32).ravel()); PG[pg] = (o, m, node)
# ---- props, per vertex
def vobj(name, v, n, f, mat, occ=True):
    o = obj(name, v, f, [VC]); a = o.data.color_attributes.new("alb", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[COL[mat], np.ones(len(v))].astype(np.float32).ravel()); normals(o, n)
    if not occ: o.visible_diffuse = o.visible_shadow = o.visible_glossy = o.visible_transmission = False
    return o
VO = {}
for k_, m in B["props"].items(): VO["props", k_] = vobj(k_, m["v"], m["n"], m["f"], m["mat"])
for k_, m in B["dec"].items(): VO["dec", k_] = vobj("dec" + k_, m["v"], m["n"], m["f"], m["mat"], False)
for k_, d in B["dyn"].items():
    if k_.startswith(("kick", "held")): continue
    m = d["m"]; R, t = door_xf(k_) if "door" in d else (np.eye(3), np.array(d["p"])); VO["dyn", k_] = vobj(k_, m["v"] @ R.T + t, m["n"] @ R.T, m["f"], m["mat"])
vobj("mir", B["mirror"]["v"], B["mirror"]["n"], B["mirror"]["f"], B["mirror"]["mat"])
# ---- ambient cube volume
G = (16, 19, 10); lo, hi = np.array([.08, .08, .03]), np.array([L.RX - .08, L.RY - .08, 2.62]); gx = [np.linspace(lo[i], hi[i], G[i]) for i in range(3)]; P = np.stack(np.meshgrid(*gx, indexing="ij"), -1).reshape(-1, 3); e = .0012; vv, nn = [], []
for ax in range(3):
    for s in (1, -1): d = np.zeros(3); d[ax] = s; a, b = np.roll(np.eye(3)[ax], 1), np.roll(np.eye(3)[ax], 2); a, b = (a, b) if s > 0 else (b, a); vv.append(np.stack([P + d*e + q*e for q in (a - .5*b, -.5*a + b, -.5*a - .5*b)], 1)); nn.append(np.tile(d, (len(P), 3, 1)))
vv, nn = np.stack(vv, 1).reshape(-1, 3), np.stack(nn, 1).reshape(-1, 3); VO["vol", 0] = vobj("vol", vv, nn, np.arange(len(vv)).reshape(-1, 3), np.full(len(vv), 0), False)
bk = sc.render.bake; bk.margin = 6; bk.use_clear = True; bk.margin_type = "EXTEND"; res = {}; t0 = time.time()
def sel(o):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def oidn(img, W, H):
    """edge-preserving clean-up of a light map with Open Image Denoise through the compositor"""
    sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); a = t.nodes.new("CompositorNodeImage"); a.image = img; d = t.nodes.new("CompositorNodeDenoise"); d.use_hdr = True; c = t.nodes.new("CompositorNodeComposite"); t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], c.inputs[0]); r = sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.image_settings.color_mode = "RGB"; r.filepath = f"{OUT}/_dn.exr"
    if not sc.camera: co = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(co); sc.camera = co
    bpy.ops.render.render(write_still=True); q = bpy.data.images.load(f"{OUT}/_dn.exr", check_existing=False); x = np.empty(W*H*4, np.float32); q.pixels.foreach_get(x); bpy.data.images.remove(q); sc.use_nodes = False; return x.reshape(H, W, 4)[..., :3]
only = os.environ.get("ONLY", "").split(",") if os.environ.get("ONLY") else None
def bake_v(key, typ, pf, spp):
    o = VO[key]; sel(o); a = o.data.color_attributes.get("bk") or o.data.color_attributes.new("bk", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a; cy.samples = spp; kw = dict(pass_filter=pf) if typ == "DIFFUSE" else {}; bpy.ops.object.bake(type=typ, target="VERTEX_COLORS", **kw); x = np.empty(len(o.data.vertices) * 4, np.float32); o.data.color_attributes["bk"].data.foreach_get("color", x); return x.reshape(-1, 4)[:, :3].copy()
wd.light_settings.distance = .22
if not only or "ao" in only:
    for key in VO:
        if key[0] in ("props", "dyn"): res["ao", key] = bake_v(key, "AO", None, int(48 * max(Q, .3)))[:, 0]
    print("ao", round(time.time() - t0), flush=True)
for g in (0, 1):
    if only and f"g{g}" not in only: continue
    for gr, e, s in em: e.inputs[1].default_value = s if gr == g else 0
    for pg, (o, m, node) in PG.items():
        W, H = SZ[pg]
        for nm, pf, spp in (("dir", {"DIRECT"}, 40), ("ind", {"INDIRECT"}, 72)):
            im = bpy.data.images.new(f"lm{pg}{g}{nm}", W, H, float_buffer=True); im.colorspace_settings.name = "Non-Color"; node.image = im; m.node_tree.nodes.active = node; sel(o); cy.samples = max(4, int(spp * Q)); bpy.ops.object.bake(type="DIFFUSE", pass_filter=pf); im.pack(); res["lm", pg, g, nm] = oidn(im, W, H).astype(np.float16); bpy.data.images.remove(im)
        print("page", pg, g, round(time.time() - t0), flush=True)
    for key in VO:
        res["v", key, g, "dir"] = bake_v(key, "DIFFUSE", {"DIRECT"}, max(8, int(64 * Q))).astype(np.float16); res["v", key, g, "ind"] = bake_v(key, "DIFFUSE", {"INDIRECT"}, max(8, int((160 if key[0] == "vol" else 110) * Q))).astype(np.float16)
    print("verts", g, round(time.time() - t0), flush=True)
res["volgrid"] = (G, lo, hi); pickle.dump(res, open(f"{OUT}/bake{'_' + '_'.join(only) if only else ''}.pkl", "wb"), protocol=4); print("done", round(time.time() - t0))
