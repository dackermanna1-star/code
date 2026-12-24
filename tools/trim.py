"""Give thin sheets a real back, bake short-range occlusion for every vertex, drop faces nothing can ever see.
usage: trim.py BUILD.pkl OUT.pkl [samples]"""
import sys, os, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, layout as L
from meshlib import MAT, rot
B = pickle.load(open(sys.argv[1], "rb")); spp = int(sys.argv[3]) if len(sys.argv) > 3 else 40; t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = spp; sc.cycles.use_adaptive_sampling = False; wd = bpy.data.worlds.new("w"); sc.world = wd; wd.light_settings.distance = .22
SH = [MAT["paper"], MAT["towel"], MAT["soiled"]]; KEYS = [k for k in ("v", "n", "mat", "rnd", "mask", "uv", "tl")]
def double(m):
    q = np.isin(m["mat"], SH); fq = q[m["f"]].all(1)
    if not fq.any(): return m
    # leave closed solids alone: only open sheets have boundary edges
    ix = np.where(q)[0]; mp = np.full(len(m["v"]), -1); mp[ix] = np.arange(len(ix)) + len(m["v"]); r = {k: (np.concatenate([m[k], m[k][ix]]) if k in m else None) for k in KEYS}; r["n"][len(m["v"]):] *= -1; r["f"] = np.vstack([m["f"], mp[m["f"][fq]][:, ::-1]]); r["__m"] = 1
    r["v"] = r["v"].copy(); a = np.r_[ix, np.arange(len(ix)) + len(m["v"])]; r["v"][a] = r["v"][a] + r["n"][a] * .00035; return r
for k in B["props"]: B["props"][k] = double(B["props"][k])
for k, d in B["dyn"].items(): d["m"] = double(d["m"])
OBJ = []
def add(name, m, R=np.eye(3), t=np.zeros(3), bake=True):
    v, f = m["v"] @ R.T + t, m["f"]; me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32)); me.update(calc_edges=True); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.shade_smooth(); me.normals_split_custom_set_from_vertices((m["n"] @ R.T).astype(np.float32).tolist()); mt = bpy.data.materials.get("m") or bpy.data.materials.new("m"); me.materials.append(mt)
    if bake: OBJ.append((name, m, o))
Rz = lambda a: rot((0, 0, 1), a); dx = lambda k: (Rz(B["dyn"][k]["angle"]), np.array(B["dyn"][k]["p"]))
for k, m in B["pages"].items(): add(f"page{k}", m)
for k, m in B["props"].items(): add(f"p_{k}", m)
for i, (k, d) in enumerate(B["dyn"].items()): add(f"d_{k}", d["m"], *((np.eye(3), np.array([40. + 2 * i, 0, 0])) if k.startswith(("kick", "held")) else dx(k) if "door" in d else (np.eye(3), np.array(d["p"]))))
for (dk, n), (pg, m) in B["doors"].items(): add(f"l_{n}", m, *dx(dk))
sc.render.bake.target = "VERTEX_COLORS"; tot = [0, 0]
for name, m, o in OBJ:
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o; a = o.data.color_attributes.new("bk", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a; bpy.ops.object.bake(type="AO", target="VERTEX_COLORS"); x = np.empty(len(m["v"]) * 4, np.float32); o.data.color_attributes["bk"].data.foreach_get("color", x); ao = x.reshape(-1, 4)[:, 0].copy()
    f = m["f"]; k = ao[f].max(1) > 0; tot[0] += len(f); tot[1] += int(k.sum()); f = f[k]; u = np.unique(f); mp = np.zeros(len(ao), int); mp[u] = np.arange(len(u))
    for q in KEYS:
        if m.get(q) is not None: m[q] = m[q][u]
    m["f"] = mp[f]; m["ao"] = ao[u]; print(name, len(k), "->", len(f), round(time.time() - t0), flush=True)
print("tris", tot); pickle.dump(B, open(sys.argv[2], "wb"), protocol=4)
