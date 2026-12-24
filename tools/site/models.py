"""CC0 models (Poly Haven, glTF) -> plain arrays, one entry per object. usage: models.py SRC OUT.pkl [name ...]"""
import sys, os, pickle, numpy as np, bpy
SRC, OUT = sys.argv[1:3]; names = sys.argv[3:] or sorted(os.listdir(f"{SRC}/ph")); R = {}
def img(m, sock):
    """follow a shader socket back to its image"""
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not b or sock not in b.inputs or not b.inputs[sock].links: return None
    n = b.inputs[sock].links[0].from_node; k = 0
    while n.type != "TEX_IMAGE" and k < 5:
        l = [i.links[0].from_node for i in n.inputs if i.links]
        if not l: return None
        n = l[0]; k += 1
    return os.path.basename(bpy.path.abspath(n.image.filepath)) if n.type == "TEX_IMAGE" else None
for k in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.import_scene.gltf(filepath=f"{SRC}/ph/{k}/{k}.gltf")
    except Exception as e: print("fail", k, e); continue
    parts = []
    for o in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
        me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); nl = len(me.loops); nv = len(me.vertices); T = len(me.loop_triangles)
        if not T: continue
        co = np.empty(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); vi = np.empty(nl, int); me.loops.foreach_get("vertex_index", vi); cn = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get("vector", cn); cn = cn.reshape(-1, 3)
        uv = np.zeros(nl * 2, np.float32)
        if me.uv_layers: me.uv_layers[0].data.foreach_get("uv", uv)
        uv = uv.reshape(-1, 2); lt = np.empty(T * 3, int); me.loop_triangles.foreach_get("loops", lt); mi = np.empty(T, int); me.loop_triangles.foreach_get("material_index", mi)
        key = np.c_[vi, np.round(uv * 8192), np.round(cn * 100)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
        N = np.linalg.inv(mw[:3, :3]).T; v = co[vi[first]] @ mw[:3, :3].T + mw[:3, 3]; n = cn[first] @ N.T; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); f = inv[lt].reshape(-1, 3)
        if np.linalg.det(mw[:3, :3]) < 0: f = f[:, ::-1]
        ms = [dict(name=m.name, c=img(m, "Base Color"), r=img(m, "Roughness"), n=img(m, "Normal"), alpha=m.blend_method != "OPAQUE" or bool(img(m, "Alpha")), bc=list(next((q.inputs["Base Color"].default_value for q in m.node_tree.nodes if q.type == "BSDF_PRINCIPLED"), (1, 1, 1, 1)))) for m in me.materials]
        parts.append(dict(name=o.name, v=v.astype(np.float32), n=n.astype(np.float32), uv=uv[first], f=f.astype(np.int32), mi=mi.astype(np.int16), mats=ms))
    R[k] = parts; A = np.vstack([p["v"] for p in parts]); print(f"{k:30s} parts {len(parts):3d} tris {sum(len(p['f']) for p in parts):7d} size {np.round(np.ptp(A, 0), 2)} lo {np.round(A.min(0), 2)} mats {sorted({m['name'] for p in parts for m in p['mats']})}", flush=True)
pickle.dump(R, open(OUT, "wb"), protocol=4)
