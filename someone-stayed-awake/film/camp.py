"""The camp, from one spot, in any light (Blender Cycles).

Real parts: the skyline (NASA/USGS SRTM heights around the Hula valley, seen from the southern end, Mount Hermon on the horizon), photoscanned rocks, wood, grass and ground
(Poly Haven, CC0), photographed skies from one place through one day (Poly Haven "qwantani", CC0). Guessed parts: the exact shore, the reeds, and who sits where.

Every light is rendered on its own, in linear light, so the edit can add them up: a fire that flickers, a dawn that comes.
usage: camp.py CAM LIGHT[,LIGHT...] OUT [--w 1920] [--spp 48] [--people keeper] [--t 0..1]
"""
import bpy, sys, os, math, gzip, time, numpy as np
from mathutils import Vector, Matrix
R = os.environ["DAWN"]; A = sys.argv; CAM, LIGHTS, OUT = A[1], A[2].split(","), A[3]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
RW, SPP, WHO = opt("--w", 1920), opt("--spp", 48), opt("--people", ""); VIEW = 38.0         # compass direction the wide camera looks in
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; S = C.scene; rng = np.random.default_rng(7); sm = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1))
FIRE = Vector((.75, 4.7, 0)); LEVEL = -.42

def noise(shape, seed, lo, hi, p=1.8):
    r = np.random.default_rng(seed); h, w = shape; fy, fx = np.meshgrid(np.fft.fftfreq(h) * h, np.fft.rfftfreq(w) * w, indexing="ij"); k = np.hypot(fy, fx); a = np.where(k > 0, np.maximum(k, lo) ** -p, 0) * np.exp(-(k / hi) ** 4) * (1 - np.exp(-(k / (.5 * lo)) ** 4)); n = np.fft.irfft2((r.normal(size=k.shape) + 1j * r.normal(size=k.shape)) * a, s=shape); return (n / n.std()).astype(np.float32)
def mesh(name, v, f, smooth=True, uv=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); n = f.shape[1]; me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, n)); me.polygons.foreach_set("loop_total", np.full(len(f), n)); me.polygons.foreach_set("use_smooth", np.full(len(f), smooth))
    if uv is not None: l = me.uv_layers.new(); l.data.foreach_set("uv", np.asarray(uv, np.float32)[f.ravel()].ravel())
    me.update(calc_edges=True); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def gridf(h, w): i = np.arange(h * w).reshape(h, w); return np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
def attr(o, name, val): a = o.data.attributes.new(name, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(val, np.float32).ravel())

# ------------------------------------------------------------------ materials
def nodes(name): m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; return m, nt, nt.nodes["Principled BSDF"]
def N(nt, t, **k):
    n = nt.nodes.new(t)
    for a, b in k.items(): setattr(n, a, b)
    return n
def mixc(nt, f, a, b): n = N(nt, "ShaderNodeMix", data_type="RGBA"); nt.links.new(f, n.inputs[0]); [nt.links.new(x, n.inputs[i]) if hasattr(x, "links") else setattr(n.inputs[i], "default_value", x) for x, i in ((a, 6), (b, 7))]; return n.outputs[2]
def mixf(nt, f, a, b): n = N(nt, "ShaderNodeMix"); nt.links.new(f, n.inputs[0]); [nt.links.new(x, n.inputs[i]) if hasattr(x, "links") else setattr(n.inputs[i], "default_value", x) for x, i in ((a, 2), (b, 3))]; return n.outputs[0]
def img(nt, path, vec, data=False): n = N(nt, "ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True); n.image.colorspace_settings.name = "Non-Color" if data else "sRGB"; nt.links.new(vec, n.inputs[0]); return n.outputs[0]
def tex(nt, a, vec):
    import glob; d = f"{R}/ph/a/t/{a}"; g = lambda k: glob.glob(f"{d}/{k}.*")[0]; return img(nt, g("Diffuse"), vec), img(nt, g("Rough"), vec, True), img(nt, g("Displacement"), vec, True)
def ground_mat():
    m, nt, b = nodes("ground"); L = nt.links.new; tc = N(nt, "ShaderNodeTexCoord"); V = {}
    for a, s in (("brown_mud_leaves_01", .42), ("brown_mud_02", .36), ("burned_ground_01", .55), ("damp_sand", .5)):
        mp = N(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (s, s, s); mp.inputs["Rotation"].default_value = (0, 0, s * 9); L(tc.outputs["Object"], mp.inputs[0]); V[a] = tex(nt, a, mp.outputs[0])
    at = lambda n: (lambda q: q.outputs["Fac"])(N(nt, "ShaderNodeAttribute", attribute_name=n)); wet, burn, mixk = at("wet"), at("burn"), at("mix"); c, r, h = V["brown_mud_leaves_01"]
    for f, a in ((mixk, "brown_mud_02"), (wet, "damp_sand"), (burn, "burned_ground_01")): c2, r2, h2 = V[a]; c, r, h = mixc(nt, f, c, c2), mixf(nt, f, r, r2), mixf(nt, f, h, h2)
    dark = mixc(nt, wet, c, (.05, .04, .032, 1)); half = N(nt, "ShaderNodeMix", data_type="RGBA"); half.inputs[0].default_value = .55; L(c, half.inputs[6]); L(dark, half.inputs[7]); hsv = N(nt, "ShaderNodeHueSaturation"); hsv.inputs["Value"].default_value = .72; hsv.inputs["Saturation"].default_value = .85; L(half.outputs[2], hsv.inputs["Color"]); L(hsv.outputs[0], b.inputs["Base Color"])
    rr = mixf(nt, wet, r, .22); L(rr, b.inputs["Roughness"]); bp = N(nt, "ShaderNodeBump"); bp.inputs["Strength"].default_value = .75; bp.inputs["Distance"].default_value = .035; L(h, bp.inputs["Height"]); L(bp.outputs[0], b.inputs["Normal"]); return m
def plain(name, col, rough=.8, spec=.3, noise_=0.0, scale=30):
    m, nt, b = nodes(name); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = spec; b.inputs["Base Color"].default_value = (*col, 1)
    if noise_: n = N(nt, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; r = N(nt, "ShaderNodeMix", data_type="RGBA"); r.inputs[6].default_value = (*(c * (1 - noise_) for c in col), 1); r.inputs[7].default_value = (*(min(1, c * (1 + noise_)) for c in col), 1); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[2], b.inputs["Base Color"])
    return m
def water_mat():
    m, nt, b = nodes("water"); L = nt.links.new; b.inputs["Base Color"].default_value = (.010, .016, .015, 1); b.inputs["IOR"].default_value = 1.333; b.inputs["Specular IOR Level"].default_value = .5; tc = N(nt, "ShaderNodeTexCoord"); cd = N(nt, "ShaderNodeCameraData"); mr = N(nt, "ShaderNodeMapRange"); mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = 8, 600, .015, .16; L(cd.outputs["View Distance"], mr.inputs[0]); L(mr.outputs[0], b.inputs["Roughness"]); prev = None
    for sc, st, di in (((.55, 1.6, 1), .30, .05), ((2.2, 6.5, 1), .22, .02), ((9, 19, 1), .10, .006)):
        mp = N(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = sc; mp.inputs["Location"].default_value = (0, T * .5, T * .7); L(tc.outputs["Object"], mp.inputs[0]); n = N(nt, "ShaderNodeTexNoise"); n.inputs["Detail"].default_value = 3; L(mp.outputs[0], n.inputs[0]); bp = N(nt, "ShaderNodeBump"); bp.inputs["Strength"].default_value = st; bp.inputs["Distance"].default_value = di; L(n.outputs[0], bp.inputs["Height"]); prev and L(prev, bp.inputs["Normal"]); prev = bp.outputs[0]
    L(prev, b.inputs["Normal"]); return m
def hill_mat():
    m, nt, b = nodes("hills"); L = nt.links.new; v = N(nt, "ShaderNodeVertexColor"); v.layer_name = "Col"; L(v.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0; return m
T = opt("--t", 0.0)

# ------------------------------------------------------------------ the land
def shore_y(x): return 10.2 + .9 * np.sin(x * .16 + .6) + .45 * np.sin(x * .53 + 2) - .012 * (x + 2) ** 2 * (np.abs(x) < 26) - 8.1 * (np.abs(x) >= 26)
n = 900; X, Y = np.meshgrid(np.linspace(-32, 32, n), np.linspace(-26, 38, n)); d = shore_y(X) - Y; und = noise((n, n), 3, 3, 24, 2.0); fine = noise((n, n), 4, 24, 300, 1.5)
Z = np.where(d > 0, .034 * d + .10 * sm(d / 5), .09 * d) + LEVEL + .02 + (.045 * und + .010 * fine) * sm((d + 2) / 4) + .35 * sm((-Y - 6) / 14); hr = np.hypot(X - FIRE.x, Y - FIRE.y); base = None
Z -= .05 * np.exp(-(hr / .55) ** 2); Z = Z.astype(np.float32); hz = lambda x, y: float(Z[int(np.clip((y + 26) / 64 * (n - 1), 0, n - 1)), int(np.clip((x + 32) / 64 * (n - 1), 0, n - 1))])
g = mesh("ground", np.stack([X, Y, Z], -1).reshape(-1, 3), gridf(n, n)); above = Z - LEVEL; attr(g, "wet", sm(1.15 - above / .16 + .22 * und)); attr(g, "burn", sm(1.45 - hr / .62 + .20 * und + .10 * fine)); attr(g, "mix", sm(.5 + .8 * noise((n, n), 9, 2, 16, 1.6) + .3 * fine)); g.data.materials.append(ground_mat()); FIRE.z = hz(FIRE.x, FIRE.y)
w = mesh("water", [(-26000, 6, LEVEL), (26000, 6, LEVEL), (26000, 30000, LEVEL), (-26000, 30000, LEVEL)], [(0, 1, 2, 3)]); w.data.materials.append(water_mat())
# the real hills, by direction and distance
LAT, LON, LAKE = 33.045, 35.610, 78.0
def tile(nm): return np.frombuffer(gzip.open(f"{R}/dem/{nm}.hgt.gz").read(), ">i2").reshape(3601, 3601).astype(np.float32)
dem = np.vstack([tile("N33E035")[:-1], tile("N32E035")]); dem[dem < -500] = 0
def heights(e, nn):
    la, lo = LAT + nn / 110920, LON + e / (111320 * math.cos(math.radians(LAT))); y, x = np.clip((34 - la) * 3600, 0, 7198), np.clip((lo - 35) * 3600, 0, 3599); i, j = y.astype(int), x.astype(int); a, b = y - i, x - j; return (dem[i, j] * (1 - a) * (1 - b) + dem[i + 1, j] * a * (1 - b) + dem[i, j + 1] * (1 - a) * b + dem[i + 1, j + 1] * a * b)
az, ds = np.meshgrid(np.radians(np.linspace(-125, 125, 1500)), np.geomspace(900, 62000, 520)); e_, n_ = ds * np.sin(az + math.radians(VIEW)), ds * np.cos(az + math.radians(VIEW)); H_ = heights(e_, n_); zz = H_ - LAKE - ds ** 2 / (2 * 6371000 * 1.17); zz = np.where(H_ < LAKE + 6, -40, zz); hx, hy = ds * np.sin(az), ds * np.cos(az)
h = mesh("hills", np.stack([hx, hy, zz], -1).reshape(-1, 3), gridf(*az.shape)); gy, gx = np.gradient(H_); q = noise(az.shape, 5, 20, 420, 1.2); veg = sm(.55 + .5 * q + .05 * np.abs(gx)); col = np.stack([.205 - .105 * veg, .172 - .070 * veg, .105 - .058 * veg], -1); sn = sm((H_ - 1750 - 130 * q) / 260)[..., None]; col = col * (1 - sn) + .82 * sn; ca = h.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT"); ca.data.foreach_set("color", np.concatenate([col, np.ones((*az.shape, 1))], -1).astype(np.float32).ravel()); h.data.materials.append(hill_mat())

# ------------------------------------------------------------------ things that lie and grow about
def lib(name):
    f = f"{R}/ph/a/m/{name}/{name}.blend"
    with bpy.data.libraries.load(f) as (a, b): b.objects = [o for o in a.objects]
    k = [o for o in b.objects if o and o.type == "MESH" and "geo" not in o.name]; want = WANT.get(name, "LOD0"); lods = [o for o in k if want in o.name] or k; return lods
LIB = {}; WANT = dict(grass_medium_01="large_", grass_medium_02="grass_medium_02_", stone_01="LOD1", namaqualand_stones_01="LOD1", namaqualand_rocks_01="LOD1", island_tree_01="island_tree_01_LOD1", island_tree_02="island_tree_02_LOD1", searsia_burchellii="small_LOD1")
def put(name, x, y, rot=0.0, s=1.0, part=None, tilt=(0, 0), dz=0.0, whole=False):
    if name not in LIB: LIB[name] = lib(name)
    src = LIB[name]; out = []; pick = src if whole else [src[(int(abs(x * 977 + y * 331)) if part is None else part) % len(src)]]
    for o in pick:
        q = bpy.data.objects.new(name, o.data); S.collection.objects.link(q); bb = np.array(o.bound_box); c = bb.mean(0) if not whole else np.zeros(3); lo = bb[:, 2].min() if not whole else 0; q.matrix_world = Matrix.Translation((x, y, hz(x, y) + dz)) @ Matrix.Rotation(rot, 4, "Z") @ Matrix.Rotation(tilt[0], 4, "X") @ Matrix.Rotation(tilt[1], 4, "Y") @ Matrix.Scale(s, 4) @ Matrix.Translation((-c[0], -c[1], -lo)) @ (o.matrix_basis.to_3x3().to_4x4() if whole else Matrix()); out.append(q)
    return out
put("dead_tree_trunk", -2.1, 5.6, .55, .95, dz=-.04); put("dead_tree_trunk_02", 5.4, 8.4, 2.2, 1.0, dz=-.05); put("boulder_01", 3.55, 6.3, 1.0, .75, dz=-.10); put("namaqualand_boulder_03", -4.9, 8.3, .4, .55, dz=-.12); put("namaqualand_boulder_05", 5.9, 5.6, 2.4, .7, dz=-.1); put("namaqualand_boulder_06", -6.6, 4.2, 1.4, .7, dz=-.1); put("boulder_01", 9.5, 9.6, 3.0, 1.1, dz=-.3)
DN = noise((n, n), 21, 3, 40, 1.4); den = lambda x, y: float(DN[int(np.clip((y + 26) / 64 * (n - 1), 0, n - 1)), int(np.clip((x + 32) / 64 * (n - 1), 0, n - 1))]); k = 0
while k < 1500:             # stones lie in drifts, thickest along the water
    x, y = rng.uniform(-14, 14), rng.uniform(-1, 13); dd = float(shore_y(np.float64(x))) - y
    if math.hypot(x - FIRE.x, y - FIRE.y) < .75 or dd < -1.2 or rng.random() > .10 + .9 * sm(den(x, y) * .7 - .2) * (1.0 if dd < 3 else .55): continue
    put(("namaqualand_stones_01", "namaqualand_rocks_01", "stone_01")[(k * 7) % 3], x, y, rng.uniform(0, 6.3), float(np.clip(rng.lognormal(-.75, .55), .15, 1.7)), tilt=(rng.normal(0, .15), rng.normal(0, .15)), dz=-.018); k += 1
for i in range(26): a = rng.uniform(0, 6.28); r_ = rng.uniform(1.0, 5); put(("dry_branches_medium_01", "bark_debris_01")[i % 3 == 2], FIRE.x + r_ * math.cos(a) * 1.3, FIRE.y + r_ * math.sin(a), rng.uniform(0, 6.3), rng.uniform(.3, .9))
for i in range(6): put("dry_branches_medium_01", FIRE.x + 1.25 + rng.normal(0, .10), FIRE.y + .75 + rng.normal(0, .10), rng.normal(.4, .25), rng.uniform(.6, .9), dz=.03 * i)          # the wood that has to last the night
k = 0
while k < 5200:             # grass keeps off the trodden ground round the fire
    x, y = rng.uniform(-26, 26), rng.uniform(-5, 13.5); dd = float(shore_y(np.float64(x))) - y; hd = math.hypot((x - .3) / 1.35, y - 4.4); k += 1
    if dd < .25 or rng.random() > sm((hd - 2.7 - .8 * den(x, y)) / 2.2) * (.35 + .65 * sm(den(y, x) + .8)) or (abs(x + .3) < 1.3 and y < 2.4): continue
    put("grass_medium_01" if k % 4 == 0 else "grass_medium_02", x, y, rng.uniform(0, 6.3), rng.uniform(.5, 1.15) * (1.0 if hd > 5 else .6), tilt=(rng.normal(0, .12), rng.normal(0, .12)), dz=-.01)
for i in range(120):
    x, y = rng.uniform(-22, 22), rng.uniform(-2, 11.5); hd = math.hypot((x - .3) / 1.35, y - 4.4)
    if hd < 4.0 or float(shore_y(np.float64(x))) - y < .6 or (abs(x + .3) < 2 and y < 3): continue
    put(("wild_rooibos_bush", "shrub_03", "wild_rooibos_bush", "searsia_burchellii")[i % 4 if hd > 7 else i % 3], x, y, rng.uniform(0, 6.3), rng.uniform(.7, 1.4) * (.6 if i % 4 == 3 else 1))
if CAM not in ("top", "above"):
    put("island_tree_02", -9.4, 8.0, 1.1, 1.15, part=0, dz=-.1); put("island_tree_01", 17.5, 9.5, 2.6, .9, part=0, dz=-.2)
# reeds, made blade by blade
def reeds(seed, k=70, hgt=2.1):
    r = np.random.default_rng(seed); V, F, U = [], [], []; b0 = 0
    for i in range(k):
        x, y = r.normal(0, .28, 2); hh = hgt * r.uniform(.55, 1.1); ang = r.uniform(0, 6.28); bend = r.uniform(.05, .42) * hh; wd = r.uniform(.004, .009); seg = 7; dx, dy = math.cos(ang), math.sin(ang); br = r.random() < .22; tz = r.uniform(.55, .8) if br else 2
        for j in range(seg + 1): t = j / seg; ww = wd * (1 - t ** 2.2 * .92); u = bend * t ** 2.3; z = hh * t - bend * .35 * t ** 3; (br and t > tz) and (z := hh * tz - (t - tz) * hh * .55, u := u + (t - tz) * hh * .5); V += [(x + dx * u - dy * ww, y + dy * u + dx * ww, z), (x + dx * u + dy * ww, y + dy * u - dx * ww, z)]
        F += [(b0 + 2 * j, b0 + 2 * j + 1, b0 + 2 * j + 3, b0 + 2 * j + 2) for j in range(seg)]; b0 += 2 * (seg + 1)
        if r.random() < .10:        # a seed head
            zc = hh * .93; m_ = 6; cx_, cy_ = x + dx * bend * .88, y + dy * bend * .88; lv = ((0, .004), (.02, .010), (.09, .011), (.13, .008), (.15, .002)); V += [(cx_ + q_ * math.cos(a) + dx * h_ * .25, cy_ + q_ * math.sin(a) + dy * h_ * .25, zc + h_) for h_, q_ in lv for a in np.linspace(0, 2 * math.pi, m_, endpoint=False)]; F += [(b0 + l_ * m_ + a, b0 + l_ * m_ + (a + 1) % m_, b0 + (l_ + 1) * m_ + (a + 1) % m_, b0 + (l_ + 1) * m_ + a) for l_ in range(4) for a in range(m_)]; b0 += 5 * m_
    o = mesh(f"reed{seed}", V, F); S.collection.objects.unlink(o); return o.data
reedm = plain("reed", (.150, .125, .050), .7, .25, .45, 3.0); RD = [reeds(40 + i, hgt=(2.3, 1.9, 2.6, 1.6)[i % 4]) for i in range(8)]; [q.materials.append(reedm) for q in RD]
for i in range(1100):
    x = rng.uniform(-30, 30); y = shore_y(np.float64(x)) + rng.uniform(-.7, 3.4) + (0 if abs(x) < 14 else rng.uniform(0, 6)); gap = -3.6 < x < 7.4
    if gap and (i % 16 or y < 11.5): continue
    q = bpy.data.objects.new("reed", RD[i % 8]); S.collection.objects.link(q); q.location = (x, y, max(hz(x, y), LEVEL - .5)); q.rotation_euler = (0, 0, rng.uniform(0, 6.3)); s = rng.uniform(.7, 1.15) * (.6 if gap else 1); q.scale = (s, s, s)

# ------------------------------------------------------------------ the fire's own things: burnt wood, coals, and the light
char = plain("char", (.012, .010, .009), .85, .25, .5, 40); coal, nt, b = nodes("coal"); nz = N(nt, "ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 26; nz.inputs["Detail"].default_value = 6; rp = N(nt, "ShaderNodeValToRGB"); rp.color_ramp.elements[0].position = .47; rp.color_ramp.elements[0].color = (0, 0, 0, 1); rp.color_ramp.elements[1].position = .74; rp.color_ramp.elements[1].color = (1, .17, .018, 1); nt.links.new(nz.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], b.inputs["Emission Color"]); b.inputs["Base Color"].default_value = (.02, .017, .015, 1); b.inputs["Roughness"].default_value = .95
FL = "fire" in LIGHTS or any(l.startswith("ember") for l in LIGHTS)
def burnt(src, name):
    d = src.data.copy(); mm = d.materials[0].copy(); d.materials[0] = mm; nt = mm.node_tree; b = [q for q in nt.nodes if q.type == "BSDF_PRINCIPLED"][0]; L = nt.links.new; ln = b.inputs["Base Color"].links; tc = N(nt, "ShaderNodeNewGeometry"); sub = N(nt, "ShaderNodeVectorMath", operation="DISTANCE"); sub.inputs[1].default_value = FIRE + Vector((0, 0, .10)); L(tc.outputs["Position"], sub.inputs[0]); mr = N(nt, "ShaderNodeMapRange"); mr.inputs[1].default_value, mr.inputs[2].default_value = .16, .52; L(sub.outputs["Value"], mr.inputs[0]); src_ = ln[0].from_socket if ln else None
    g_ = N(nt, "ShaderNodeMix", data_type="RGBA"); g_.inputs[6].default_value = (.010, .009, .008, 1); (L(src_, g_.inputs[7]) if src_ else None); L(mr.outputs[0], g_.inputs[0]); h_ = N(nt, "ShaderNodeHueSaturation"); h_.inputs["Value"].default_value = .55; L(g_.outputs[2], h_.inputs["Color"]); L(h_.outputs[0], b.inputs["Base Color"]); nz = N(nt, "ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 34; nz.inputs["Detail"].default_value = 5; rp = N(nt, "ShaderNodeValToRGB"); rp.color_ramp.elements[0].position = .50; rp.color_ramp.elements[0].color = (0, 0, 0, 1); rp.color_ramp.elements[1].position = .72; rp.color_ramp.elements[1].color = (1, .16, .016, 1); L(tc.outputs["Position"], nz.inputs[0]); L(nz.outputs[0], rp.inputs[0]); L(rp.outputs[0], b.inputs["Emission Color"])
    m3 = N(nt, "ShaderNodeMath", operation="SUBTRACT"); m3.inputs[0].default_value = 1; mr2 = N(nt, "ShaderNodeMapRange"); mr2.inputs[1].default_value, mr2.inputs[2].default_value = .06, .30; L(sub.outputs["Value"], mr2.inputs[0]); L(mr2.outputs[0], m3.inputs[1]); m4 = N(nt, "ShaderNodeMath", operation="MULTIPLY"); m4.name = "glow"; L(m3.outputs[0], m4.inputs[0]); m4.inputs[1].default_value = 0; L(m4.outputs[0], b.inputs["Emission Strength"]); GLOW.append(m4); return d
GLOW = []; lib_ = lambda q: LIB.setdefault(q, lib(q)) if q not in LIB else LIB[q]; W1, W2 = burnt(lib_("dead_tree_trunk")[0], "w1"), [burnt(q, "w2") for q in lib_("dry_branches_medium_01")]
for i in range(15):
    a = i * 2.4 + .3; big = i % 3 == 0; d = W1 if big else W2[i % 3]; bb = np.array([v.co[:] for v in d.vertices]); lo, hi = bb.min(0), bb.max(0); ax = int((hi - lo).argmax()); want = rng.uniform(.48, .74); sc = want / (hi - lo)[ax]; o = bpy.data.objects.new("log", d); S.collection.objects.link(o); th = 1.35 if not big else .95; r_ = want * rng.uniform(.30, .46)
    turn = Matrix.Rotation(-math.pi / 2, 4, "Z") if ax == 1 else Matrix(); o.matrix_world = Matrix.Translation((FIRE.x + r_ * math.cos(a), FIRE.y + r_ * math.sin(a), FIRE.z + .055 + .035 * (i % 3) + (0 if big else .05))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(rng.uniform(.10, .30) if big else rng.uniform(.2, .55), 4, "Y") @ turn @ Matrix.Diagonal((sc, sc * th, sc * th, 1) if ax == 0 else (sc * th, sc, sc * th, 1)) @ Matrix.Translation(-Vector((lo + hi) / 2))
me = LIB["stone_01"][0].data.copy(); me.materials.clear(); me.materials.append(coal)
for i in range(90): r_ = abs(rng.normal(0, .17)); a = rng.uniform(0, 6.28); q = bpy.data.objects.new("coal", me); S.collection.objects.link(q); q.location = (FIRE.x + r_ * math.cos(a), FIRE.y + r_ * math.sin(a), FIRE.z + .012 + .05 * math.exp(-(r_ / .13) ** 2)); s = rng.uniform(.06, .15) * .5; q.scale = (s * 1.3, s, s); q.rotation_euler = rng.uniform(0, 6, 3)

# ------------------------------------------------------------------ people
fur = plain("fur", (.120, .092, .066), .85, .2, .6, 6); skin, hair, hide = plain("skin", (.098, .052, .032), .80, .16, .50, 13), plain("hair", (.012, .009, .007), .5, .4), plain("hide", (.060, .046, .034), .95, .12, .7, 11)
def person(pose, x, y, face, dz=0.0, s=1.0):
    """face: the point this one looks at"""
    if "people" not in LIB:
        with bpy.data.libraries.load(os.environ.get("PEOPLE", f"{R}/hum/people.blend")) as (a, b): b.objects = list(a.objects)
        LIB["people"] = {o.name: o for o in b.objects}
    a = math.atan2(face[1] - y, face[0] - x) + math.pi / 2; M = Matrix.Translation((x, y, hz(x, y) + dz)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Scale(s, 4)
    for suf, m in (("", skin), ("_hair", hair), ("_hide", hide), ("_fur", fur)):
        o = LIB["people"][pose + suf]; q = o.copy(); q.parent = None; S.collection.objects.link(q); q.matrix_world = M; q.data.materials.clear(); q.data.materials.append(m); q.pass_index = 3
F2 = (FIRE.x, FIRE.y)
if WHO == "keeper": person("keeper", -.10, 3.92, F2)
if WHO == "feed": person("feed", -.10, 3.90, F2)
if WHO == "sleepers": person("keeper", -.10, 3.92, F2); person("sleep1", 2.7, 4.6, (2.7, 0), -.03); person("sleep2", -1.6, 4.9, (-3, 9), -.03)
if WHO == "circle":
    for p, a, r_ in (("lean", 203, 1.55), ("squat", 160, 1.45), ("cross", 118, 1.5), ("keeper", 72, 1.5), ("cross", 30, 1.5), ("feed", -18, 1.35), ("squat", -62, 1.55), ("keeper", 250, 1.6)): person(p, FIRE.x + r_ * math.cos(math.radians(a)), FIRE.y + r_ * math.sin(math.radians(a)), F2)
if WHO == "tale": person("elephant", FIRE.x + .35, FIRE.y + 1.75, (F2[0] - .3, F2[1] - 2)); person("cross", FIRE.x - 1.35, FIRE.y - .55, F2); person("keeper", FIRE.x - .55, FIRE.y - 1.55, F2); person("squat", FIRE.x + 1.55, FIRE.y - .5, F2); person("lean", FIRE.x + 1.0, FIRE.y - 1.7, F2); person("cross", FIRE.x - 1.75, FIRE.y + .55, F2)
if WHO == "look": put("dead_tree_trunk", FIRE.x + .35, FIRE.y + 1.92, .12, .62, dz=.02); person("keeper", FIRE.x + .10, FIRE.y + 1.55, (FIRE.x, FIRE.y - 3))

# ------------------------------------------------------------------ cameras
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); S.camera = cam; cam.data.clip_end = 90000; cam.data.clip_start = .03; ASPECT = 9 / 16
def aim(p, t, lens, f=None, stop=2.8): cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat("-Z", "Y").to_euler(); cam.data.lens = lens; cam.data.dof.use_dof = f is not None; f and (setattr(cam.data.dof, "focus_distance", f), setattr(cam.data.dof, "aperture_fstop", stop))
CAMS = dict(wide=lambda: aim((-.35, -.6, 1.22), (.6, 30, 2.6), 31), low=lambda: aim((.15, 2.55, .22), (.75, 7, .42), 32, 2.2, 4.0), back=lambda: aim((-1.05, 1.75, .92), (.45, 4.9, .60), 48, 2.45, 2.8), west=lambda: aim((.6, .2, 1.25), (-24, 25, 2.6), 30), outside=lambda: aim((-6.6, -.3, .95), (.55, 4.75, .55), 50, 8.6, 4.0), top=lambda: aim((FIRE.x, FIRE.y - .01, 34), (FIRE.x, FIRE.y, 0), 30), above=lambda: aim((.55, 1.9, 8.4), (.55, 4.45, 0), 38), mine=lambda: aim((.20, 3.15, .80), (.95, 6.6, .42), 26, 2.0, 5.6), far=lambda: aim((-1.5, -14, 2.4), (2.5, 20, 3.3), 45))
CAMS[CAM]()

# ------------------------------------------------------------------ light, one kind at a time
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes["Background"]; env = N(nt, "ShaderNodeTexEnvironment"); mp = N(nt, "ShaderNodeMapping"); tc = N(nt, "ShaderNodeTexCoord"); nt.links.new(tc.outputs["Generated"], mp.inputs[0]); nt.links.new(mp.outputs[0], env.inputs[0]); nt.links.new(env.outputs[0], bg.inputs[0])
#            photographed sky   compass bearing of its bright side, brightness
SKY = dict(gold=("late_afternoon", 104, 1.0), night=("moonrise", 170, .020), moon=("moonrise", 150, .05), dawn=("dawn", 62, .35), sunrise=("sunrise", 64, .7), morning=("morning", 78, 1.0), midmorning=("mid_morning", 105, 1.0), noon=("noon", 180, 1.0), afternoon=("afternoon", 255, 1.0), late=("late_afternoon", 280, 1.0), sunset=("sunset", 297, 1.0), dusk=("dusk_1", 298, .5), dusk2=("dusk_2", 298, .35))
HDRAZ = 216.0       # where the sun sits in all of these pictures
fl = []
for (x, y, z), e in (((0, 0, .34), 26), ((.09, .06, .62), 15), ((-.10, -.05, .16), 11)): l = bpy.data.lights.new("fire", "POINT"); l.energy = e; l.color = (1, .42, .12); l.shadow_soft_size = .13; o = bpy.data.objects.new("fire", l); S.collection.objects.link(o); o.location = FIRE + Vector((x, y, z)); fl.append(o)
def light(name):
    on = name in ("fire", "ember"); [setattr(o, "hide_render", not on) for o in fl]; k = {"fire": 1.0, "ember": .06}.get(name, 0); [setattr(o.data, "energy", e * k) for o, e in zip(fl, (26, 15, 11))]; coal.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = {"fire": 7.0, "ember": 5.0}.get(name, 0); [setattr(q.inputs[1], "default_value", {"fire": 6.0, "ember": 4.0}.get(name, 0)) for q in GLOW]
    if on: bg.inputs[1].default_value = 0; return
    f, brg, e = SKY[name]; env.image = bpy.data.images.load(f"{R}/ph/a/s/qwantani_{f}_puresky.hdr", check_existing=True); bg.inputs[1].default_value = e
    # u = .5 - atan2(y, x) / 2pi in Blender: put the picture's sun at the wanted bearing
    want = math.radians(90 - (brg - VIEW)); have = math.radians(180 - HDRAZ); mp.inputs["Rotation"].default_value = (0, 0, have - want)
S.render.engine = "CYCLES"; cy = S.cycles; cy.samples = SPP; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02; cy.use_denoising = True; cy.denoiser = "OPENIMAGEDENOISE"; cy.max_bounces = 5; cy.diffuse_bounces = 2; cy.glossy_bounces = 3; cy.transparent_max_bounces = 12; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 4; S.render.threads_mode = "FIXED"; S.render.threads = opt("--j", 4)
S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = RW, round(RW * ASPECT / 2) * 2; S.view_settings.view_transform = "Raw"; S.render.image_settings.file_format = "OPEN_EXR"; S.render.image_settings.color_depth = "16"; S.render.image_settings.color_mode = "RGBA"; S.render.use_persistent_data = True; S.view_layers[0].use_pass_z = True; S.view_layers[0].use_pass_object_index = True; w.pass_index = 1; h.pass_index = 2
S.use_nodes = True; ct = S.node_tree; ct.nodes.clear(); rl = ct.nodes.new("CompositorNodeRLayers"); co = ct.nodes.new("CompositorNodeComposite"); ct.links.new(rl.outputs["Image"], co.inputs[0]); fo = ct.nodes.new("CompositorNodeOutputFile"); fo.format.file_format = "OPEN_EXR"; fo.format.color_depth = "32"; fo.format.color_mode = "RGB"; cb = ct.nodes.new("CompositorNodeCombRGBA" if False else "CompositorNodeCombineColor"); ct.links.new(rl.outputs["Depth"], cb.inputs[0]); ct.links.new(rl.outputs["IndexOB"], cb.inputs[1]); ct.links.new(cb.outputs[0], fo.inputs[0])
os.makedirs(OUT, exist_ok=True)
def rd(f): i = bpy.data.images.load(f); i.colorspace_settings.name = "Non-Color"; w_, h_ = i.size; a = np.empty(w_ * h_ * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h_, w_, 4)[::-1]
for k, name in enumerate(LIGHTS):
    t0 = time.time(); light(name); tag = f"{OUT}/{CAM}{'_' + WHO if WHO else ''}_{name}"; fo.base_path = OUT; fo.file_slots[0].path = f"z{os.getpid()}_"; S.render.filepath = tag + ".exr"; bpy.ops.render.render(write_still=True); a = rd(tag + ".exr"); np.save(tag + ".npy", a.astype(np.float16)); os.remove(tag + ".exr"); z = f"{OUT}/z{os.getpid()}_{S.frame_current:04d}.exr"
    if k == 0: q = rd(z); np.savez(f"{OUT}/{CAM}{'_' + WHO if WHO else ''}_depth.npz", z=np.minimum(q[..., 0], 65000).astype(np.float32), id=np.round(q[..., 1]).astype(np.uint8), cam=np.array(cam.matrix_world), lens=cam.data.lens)
    os.remove(z); print("DONE", tag, "%.0f s" % (time.time() - t0), flush=True)
