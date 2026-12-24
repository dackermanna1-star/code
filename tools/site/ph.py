"""Scanned models: thinning, texture cells, placement."""
import os, pickle, numpy as np, math
from kit import *
SRC = os.environ.get("SITE_SRC", ".")
# name: (texture cell, triangle budget per part or None)
CFG = dict(overhead_crane=(1024, 9000), worn_metal_rack=(512, None), power_box_01=(1024, 7000), utility_box_01=(512, 2600), utility_box_02=(512, 3000), old_drill_press=(1024, 7000), drill_press_01=(512, 1100), bench_vice_01=(512, None), metal_tool_chest=(1024, 2600), tool_cart=(512, 7000), metal_toolbox=(512, 2200), industrial_storage_cart=(1024, 6000), hand_truck=(512, 5000), old_military_compressor=(1024, 11000), portable_welding_cart=(1024, 9000), propane_tank=(512, 2600), Barrel_01=(512, 1800), Barrel_02=(512, 1500), barrel_03=(512, None), barrel_stove=(1024, 5200), covered_car=(1024, None), old_tyre=(512, 1500), rusted_wheel_rim_01=(256, 3000), concrete_road_barrier=(512, 2600), metal_trash_can=(512, 2200), wooden_crate_01=(512, 2400), wooden_crate_02=(512, 2400), cardboard_box_01=(512, 2600), plastic_crate_01=(256, 5200), plastic_crate_02=(256, 3600), plastic_crate_03=(256, 6000), hanging_industrial_lamp=(512, 2600), industrial_wall_lamp=(256, 1800), modular_industrial_pipes_01=(1024, 1500), korean_fire_extinguisher_01=(512, 3400), fire_alarm=(256, 900), wall_clock=(512, 1600), metal_office_desk=(1024, None), drawer_cabinet=(512, 4200), SchoolChair_01=(512, 2200), plastic_monobloc_chair_01=(512, 1800), metal_stool_01=(256, 2200), desk_lamp_arm_01=(512, 6000), binder_notebook=(512, 1700), clipboard=(256, 1100), office_notepads=(512, None), stationery_supplies=(256, 300), vintage_stapler=(256, 700), television_02=(512, None), vintage_microwave=(512, 3000), vintage_electric_kettle=(512, 3600), electric_stove=(512, 2400), sofa_02=(1024, None), old_bed_frame=(512, 9000), boombox=(1024, 5200), street_rat=(512, 6500), dirty_football=(512, 2600), cement_bag=(512, None), ladder_sectioned_01=(512, 3400), wooden_ladder_02=(512, 3000), sledgehammer_01=(256, 1100), pipe_wrench=(256, 1800), adjustable_wrench=(256, 900), combination_wrench=(256, 800), rubber_boots=(512, 2400), garden_gloves_01=(512, 2600), oil_tin=(256, 900), small_oil_can_01=(256, 2400), lubricant_spray=(256, 900), metal_jerrycan=(512, 3000), plastic_jerrycan=(256, 2400), industrial_pastic_container=(256, 1800), wooden_bucket_01=(256, 2200), russian_food_cans_01=(256, None), vintage_oil_lamp=(256, 1500), weed_plant_02=(512, 420), fern_02=(512, 1100), nettle_plant=(512, 700), grass_medium_01=(512, 260), grass_medium_02=(512, 260), shrub_03=(512, 700), dry_branches_medium_01=(512, 1100), water_manhole_cover=(512, 1500), dartboard=(512, 2200), chess_set=(256, 420), medical_box=(512, 900), bolt_cutters_01=(256, 1200), crowbar_01=(256, 800), retro_multimeter=(256, 700), vintage_hand_drill=(256, 900), wooden_stool_01=(256, 1800), painted_wooden_chair_01=(512, None), small_wooden_table_01=(256, 1500), garden_hose_wall_mounted_01=(512, 4200), cross_pein_hammer=(256, 800), screwdriver=(256, 600), pliers=(256, 500), rusted_hacksaw=(256, 1500), measuring_tape_01=(256, 700), brass_blowtorch=(256, 2400), handsaw_wood=(256, 900), hanging_picture_frame_01=(256, 1000), potted_plant_02=(512, 2600), throw_pillows_01=(512, 900), modular_chainlink_fence=(512, 1100), rusted_spade_01=(256, 1600), metal_stool_02=(512, 1800), round_spectacles=(256, 1500), exterior_aircon_unit=(512, 3200), security_camera_01=(256, 2200), rock_moss_set_01=(1024, 900))
DROP = ("_glass", "glass_", "spectacles_glass"); LAYER0 = 0
_raw = None; _c = {}; CELLS = {}; _cur = dict(l=0, k=0, big=0)
def thin(v, n, uv, f, target):
    import bpy
    me = bpy.data.meshes.new("t"); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32)); me.update(calc_edges=True); l = me.uv_layers.new(name="u"); l.data.foreach_set("uv", uv[f.ravel()].astype(np.float32).ravel()); me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    import bmesh
    b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6); b.to_mesh(me); b.free(); me.set_sharp_from_angle(angle=math.radians(38))
    o = bpy.data.objects.new("t", me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, target / max(1, len(me.polygons))); d.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); T = len(e.loop_triangles); nl = len(e.loops)
    co = np.empty(len(e.vertices) * 3); e.vertices.foreach_get("co", co); vi = np.empty(nl, int); e.loops.foreach_get("vertex_index", vi); cn = np.empty(nl * 3, np.float32); e.corner_normals.foreach_get("vector", cn); u = np.empty(nl * 2, np.float32); e.uv_layers[0].data.foreach_get("uv", u); lt = np.empty(T * 3, int); e.loop_triangles.foreach_get("loops", lt)
    cn, u, co = cn.reshape(-1, 3), u.reshape(-1, 2), co.reshape(-1, 3); key = np.c_[vi, np.round(u * 8192), np.round(cn * 60)].astype(np.int64); _, a, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return co[vi[a]], cn[a], u[a], inv.reshape(-1)[lt].reshape(-1, 3)
CACHE = f"{SRC}/thin.pkl"
def _load():
    global _raw
    if _raw is None: _raw = pickle.load(open(f"{SRC}/models.pkl", "rb")); _c.update(pickle.load(open(CACHE, "rb")) if os.path.exists(CACHE) else {})
class _P(dict):
    def __missing__(s, k): _load(); return len(_raw[k])
PARTS = _P()
def save(): pickle.dump({k: v for k, v in _c.items()}, open(CACHE, "wb"), protocol=4)
def cell(name, mat, size):
    """give each scanned material a square of the shared texture array: whole layers for heroes, quarters and sixteenths for the rest"""
    k = name, mat["name"]
    if k in CELLS: return CELLS[k]
    d = f"{SRC}/src/ph/{name}/textures/"; q = lambda f: d + f if f else None; al = next((d + a for a in ("alpha.png", "alpha_wire.png" if "wire" in (mat["c"] or "") else "-") if os.path.exists(d + a)), None); CELLS[k] = dict(size=size, c=q(mat["c"]), n=q(mat["n"]), r=q(mat["r"]), bc=mat["bc"], alpha=al, id=len(CELLS)); return CELLS[k]
def layout():
    """assign layers after everything has been placed; returns {key: (layer, x, y, size)}"""
    L, free, out = 0, {512: [], 256: []}, {}
    for k, c in sorted(CELLS.items(), key=lambda q: (-q[1]["size"], q[0])):
        s_ = c["size"]
        if s_ == 1024: out[k] = (L, 0, 0, 1024); L += 1; continue
        if not free[512] and (s_ == 512 or not free[256]): free[512] = [(L, x, y) for y in (0, 512) for x in (0, 512)]; L += 1
        if s_ == 512: l, x, y = free[512].pop(0); out[k] = (l, x, y, 512); continue
        if not free[256]: l, x, y = free[512].pop(0); free[256] = [(l, x + i, y + j) for j in (0, 256) for i in (0, 256)]
        l, x, y = free[256].pop(0); out[k] = (l, x, y, 256)
    return out, L
def ph(name, parts=None, at=(0, 0, 0), yaw=0., k=1., R=None, budget=None, center=True, dirt=.25, wear=0., raw=False):
    """model `name` (some or all parts) standing at `at`; base centre is its own origin unless parts are picked out of a row"""
    _load(); size, tb = CFG[name]; tb = budget or tb; P_ = _raw[name]; ids = range(len(P_)) if parts is None else ([parts] if isinstance(parts, int) else parts); ms = []
    for i in ids:
        p = P_[i]; key = name, i, tb
        if key not in _c:
            out = []
            for mi in np.unique(p["mi"]):
                m = p["mats"][mi]
                if any(d in m["name"] for d in DROP): continue
                f = p["f"][p["mi"] == mi]; u, inv = np.unique(f, return_inverse=True); v, n, uv, f = p["v"][u], p["n"][u], p["uv"][u], inv.reshape(-1, 3); share = tb * len(f) / len(p["f"]) if tb else None
                if tb and len(f) > share * 1.15 and len(f) > 60: v, n, uv, f = thin(v.astype(float), n, uv, f, max(40, share))
                out.append((mi, v, n, uv, f))
            _c[key] = out
        for mi, v, n, uv, f in _c[key]:
            m = p["mats"][mi]; c = cell(name, m, size); q = M(v, f, n, "model" if not m["name"].endswith("_light") else "lampglow", uv=uv, mask=(dirt, .15 * dirt, 0, wear)); q.rnd[:, 0] = c["id"]; q.rnd[:, 1] = .5; ms.append(q)
    m = join(ms)
    if raw: return m
    if center and parts is not None: lo, hi = m.v.min(0), m.v.max(0); m.v -= [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]
    if R is not None: m = m.xf(R)
    return m.xf(rot((0, 0, 1), yaw), at, k)
