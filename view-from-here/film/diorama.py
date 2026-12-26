"""The block of world: a hill, a tree, a bench, a river and a city on one square of ground, rendered in 3D (Blender Cycles) as it ages.

usage: diorama.py SHOT OUTDIR [--fps 12] [--w 1280] [--spp 20] [--only 0,40,80]     finished frames are kept
Every shot is a path through STATES, so the same block carries on from one shot to the next.
"""
import bpy, sys, os, math, random, time, numpy as np
A = sys.argv; SHOT, OUT = A[1], A[2]
opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
RW, SPP, FPS, ONLY = opt("--w", 1280), opt("--spp", 20), opt("--fps", 8), opt("--only", "")
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; R = random.Random(8); NR = np.random.default_rng(8)
sm = lambda x: (lambda c: c * c * (3 - 2 * c))(np.clip(x, 0, 1)); lerp = lambda a, b, k: a + (b - a) * k

# ------------------------------------------------------------------ smooth noise
def noise2(x, y, seed, octaves=4):
    r = np.random.default_rng(seed); G = r.random((64, 64)); out = np.zeros_like(x); a, tot = 1.0, 0
    for o in range(octaves):
        u, v = x * 2 ** o + o * 7.3, y * 2 ** o + o * 3.1; i, j = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = sm(u - i), sm(v - j); g = lambda a_, b_: G[a_ % 64, b_ % 64]
        out += a * lerp(lerp(g(i, j), g(i + 1, j), fu), lerp(g(i, j + 1), g(i + 1, j + 1), fu), fv); tot += a; a *= .5
    return out / tot

# ------------------------------------------------------------------ the ground: square of side 10, seen from the front left corner
N = 200; B = 5.0; BOTTOM = -2.6
gx, gy = np.meshgrid(np.linspace(-B, B, N), np.linspace(-B, B, N), indexing="ij")
river = lambda x: -.35 + 1.15 * np.sin(x * .55 + .4) + .3 * np.sin(x * 1.3)
hillm = np.exp(-(((gx + 2.7) / 2.0) ** 2 + ((gy + 3.4) / 1.75) ** 2) ** 1.25)
rd = np.abs(gy - river(gx)); rn = noise2(gx * .45, gy * .45, 1); fine = noise2(gx * 1.7, gy * 1.7, 2)
channel = np.exp(-(rd / .62) ** 4)
TERRAIN = {
    "valley": .25 * rn + .05 * fine + 1.55 * hillm - .62 * channel + .25 * sm((gy - 3.2) / 2) * rn,
    "lake": .45 * rn + .16 * fine + 1.15 * hillm - 1.15 * np.exp(-(((gx - .7) / 3.6) ** 2 + ((gy - 1.1) / 2.3) ** 2) ** 2),
    "wild": .5 * rn + .10 * fine + 1.35 * hillm - .55 * np.exp(-(np.abs(gy - river(gx + 1.5) * .7 - .5) / .45) ** 4) + .5 * sm((gy - 2.8) / 2) * rn,
    "mountain": .2 * rn + 3.3 * np.exp(-(((gx + .9) / 2.5) ** 2 + ((gy + .4) / 2.4) ** 2)) * (.45 + .95 * (1 - np.abs(2 * noise2(gx * .55, gy * .55, 4, 5) - 1))) + .12 * fine,
    "beach": .55 + .35 * rn - 1.5 * sm((gy + 1.4 + .5 * np.sin(gx * .7)) / 3.4) + .8 * hillm + .04 * fine,
    "dunes": .35 + .95 * (1 - np.abs(np.sin(gx * .95 + gy * .42 + 1.7 * noise2(gx * .28, gy * .28, 6)))) ** 1.6 * (.55 + .7 * rn) + .02 * fine,
    "flat": .10 * rn + .55 * hillm - .25 * np.exp(-(rd / .5) ** 4) + .03 * fine,
    "salt": -.05 + .035 * fine + .30 * hillm,
}
COLOUR = {   # ground colours, linear
    "valley": (.105, .165, .050), "autumn": (.17, .13, .045), "wild": (.13, .17, .06), "ice": (.45, .49, .53), "gravel": (.30, .29, .27), "teal": (.055, .15, .12), "rock": (.24, .22, .20), "beach": (.52, .43, .29),
    "dunes": (.50, .15, .055), "bare": (.42, .31, .17), "salt": (.80, .78, .75), "glass": (.02, .017, .016)}

# ------------------------------------------------------------------ states of the block. trees: 0..1 cover; city: 1 standing, 0 gone; lit: share of windows; ice: thickness; sea: water level
Z = dict(land="valley", col="valley", city=1.0, lit=.24, sink=0.0, trees=.0, kind=0, hero=1.0, bench=1.0, ice=0.0, ice_x=0.0, sea=-.30, line=0.0, snow=0.0, lava=0.0, sun=.35, warm=.8, sky=.35, flowers=0.0, wsalt=0.0)
def st(base, **k): d = dict(base); d.update(k); return d
STATES = {}
STATES["now"] = Z
STATES["dusk"] = st(Z, sun=.95, warm=1.0, lit=.02, sky=.6)
STATES["day"] = st(Z, sun=2.6, warm=.25, lit=.0, sky=1.0)
STATES["ten"] = st(STATES["day"], hero=1.14)
STATES["empty"] = st(Z, lit=0.0, sun=.55, warm=.4, sky=.55, hero=1.2, bench=.6)
STATES["thousand"] = st(Z, col="autumn", lit=0.0, sink=.72, trees=1.0, hero=0.0, bench=0.0, sun=2.4, warm=.75, sky=.8)
STATES["tenk"] = st(STATES["thousand"], sink=1.0, col="valley", kind=1, sun=2.4, warm=.45)
STATES["ice"] = st(STATES["tenk"], col="ice", trees=0.0, ice=1.0, snow=1.0, sun=2.1, warm=.12, sky=1.0, city=0.0)
STATES["lake"] = st(STATES["ice"], land="lake", col="gravel", ice=0.0, snow=.15, sea=-.12, sun=2.5, warm=.3)
STATES["million"] = st(STATES["lake"], land="wild", col="wild", trees=.42, kind=1, snow=0.0, sea=-.22, sun=1.9, warm=.8, line=.6)
STATES["tenm"] = st(STATES["million"], col="teal", trees=1.0, kind=2, flowers=1.0, sun=2.3, warm=.7, sky=.8, line=.8)
STATES["mountain"] = st(STATES["million"], land="mountain", col="rock", trees=0.0, kind=2, snow=.75, line=1.0, sun=2.6, warm=.4, sea=-3.0)
STATES["beach"] = st(STATES["mountain"], land="beach", col="beach", snow=0.0, sea=.02, sun=2.7, warm=.55)
STATES["dunes"] = st(STATES["beach"], land="dunes", col="dunes", sea=-3.0, sun=3.0, warm=1.0, sky=.5)
STATES["bare"] = st(STATES["dunes"], land="flat", col="bare", sun=4.4, warm=.35, sky=1.0)
STATES["salt"] = st(STATES["bare"], land="salt", col="salt", sun=3.0, warm=.9, sky=.7)
STATES["molten"] = st(STATES["salt"], col="glass", lava=1.0, sun=1.6, warm=3.2, sky=.15)
SHOTS = {   # name: seconds, start angle, end angle, [(time, state)...]
    "intro": (12, -52, -40, [(0, "dusk"), (1.5, "dusk"), (7.5, "now"), (12, "now")]),
    "ten": (9, -40, -30, [(0, "now"), (1.2, "now"), (3.4, "day"), (6.5, "ten"), (9, "ten")]),
    "empty": (8, -46, -38, [(0, "now"), (1.5, "now"), (6.5, "empty"), (8, "empty")]),
    "forest": (13, -40, -24, [(0, "empty"), (1.0, "empty"), (10.5, "thousand"), (13, "thousand")]),
    "ice": (12, -36, -22, [(0, "tenk"), (1.2, "tenk"), (10, "ice"), (12, "ice")]),
    "thaw": (9, -22, -10, [(0, "ice"), (.8, "ice"), (7, "lake"), (9, "lake")]),
    "million": (8, -56, -46, [(0, "lake"), (.6, "lake"), (6, "million"), (8, "million")]),
    "tenm": (10, -46, -30, [(0, "million"), (.6, "million"), (7.5, "tenm"), (10, "tenm")]),
    "hundredm": (18, -30, -6, [(0, "tenm"), (.8, "tenm"), (8, "mountain"), (9.5, "mountain"), (16, "beach"), (18, "beach")]),
    "dunes": (10, -50, -38, [(0, "beach"), (.8, "beach"), (7.5, "dunes"), (10, "dunes")]),
    "billion": (10, -40, -28, [(0, "dunes"), (.8, "dunes"), (8, "bare"), (10, "bare")]),
    "salt": (9, -28, -18, [(0, "bare"), (.6, "bare"), (6.5, "salt"), (9, "salt")]),
    "recall": (17, -70, 20, [(0, "now"), (1.2, "now"), (3.2, "thousand"), (4.0, "thousand"), (5.8, "lake"), (6.4, "lake"), (8.2, "mountain"), (8.8, "mountain"), (10.6, "dunes"), (11.2, "dunes"), (15, "molten"), (17, "molten")]),
}

# ------------------------------------------------------------------ materials
def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes, t.links, t.nodes["Principled BSDF"]
def plain(name, col, rough=.85, emit=None, power=0.0, vary=0.0):
    m, t, n, l, b = nodes(name); b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough
    if emit: b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = power
    if vary:
        o = n.new("ShaderNodeObjectInfo"); h = n.new("ShaderNodeHueSaturation"); r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = 1 - vary; r.inputs["To Max"].default_value = 1 + vary
        h.inputs["Color"].default_value = (*col, 1); l.new(o.outputs["Random"], r.inputs["Value"]); l.new(r.outputs[0], h.inputs["Value"]); l.new(h.outputs[0], b.inputs["Base Color"])
    return m
def math_(n, l, op, a, b=None):
    q = n.new("ShaderNodeMath"); q.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): q.inputs[i].default_value = v
        else: l.new(v, q.inputs[i])
    return q.outputs[0]

GROUND, gt, gn, gl, gb = nodes("ground"); ca = gn.new("ShaderNodeVertexColor"); ca.layer_name = "Col"; SALT = gn.new("ShaderNodeValue"); gb.inputs["Roughness"].default_value = .95
bn = gn.new("ShaderNodeTexNoise"); bn.inputs["Scale"].default_value = 14; bn.inputs["Detail"].default_value = 5; bu = gn.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = .16; bu.inputs["Distance"].default_value = .05; gl.new(bn.outputs["Fac"], bu.inputs["Height"]); gl.new(bu.outputs[0], gb.inputs["Normal"])
vo = gn.new("ShaderNodeTexVoronoi"); vo.feature = "DISTANCE_TO_EDGE"; vo.inputs["Scale"].default_value = 1.5; vw = gn.new("ShaderNodeTexNoise"); vw.inputs["Scale"].default_value = 1.2; tc = gn.new("ShaderNodeTexCoord"); mx = gn.new("ShaderNodeVectorMath"); mx.operation = "MULTIPLY_ADD"; mx.inputs[1].default_value = (.9, .9, .9); gl.new(vw.outputs["Color"], mx.inputs[0]); gl.new(tc.outputs["Object"], mx.inputs[2]); gl.new(mx.outputs[0], vo.inputs["Vector"])
crack = gn.new("ShaderNodeMapRange"); crack.inputs["From Min"].default_value = 0; crack.inputs["From Max"].default_value = .11; crack.inputs["To Min"].default_value = 1; crack.inputs["To Max"].default_value = 0; gl.new(vo.outputs["Distance"], crack.inputs["Value"])
sc_ = gn.new("ShaderNodeMix"); sc_.data_type = "RGBA"; sc_.blend_type = "MULTIPLY"; gl.new(math_(gn, gl, "MULTIPLY", crack.outputs[0], math_(gn, gl, "MULTIPLY", SALT.outputs[0], .55)), sc_.inputs[0]); gl.new(ca.outputs["Color"], sc_.inputs[6]); sc_.inputs[7].default_value = (.42, .33, .27, 1); gl.new(sc_.outputs[2], gb.inputs["Base Color"]); LAVA = gn.new("ShaderNodeValue"); gb.inputs["Emission Color"].default_value = (1.0, .20, .03, 1); gl.new(math_(gn, gl, "MULTIPLY", math_(gn, gl, "ADD", crack.outputs[0], .02), LAVA.outputs[0]), gb.inputs["Emission Strength"])

SIDE, t_, n_, l_, sb = nodes("side"); sb.inputs["Roughness"].default_value = .95; geo = n_.new("ShaderNodeNewGeometry"); sx = n_.new("ShaderNodeSeparateXYZ"); l_.new(geo.outputs["Position"], sx.inputs[0]); ns = n_.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = .5; l_.new(geo.outputs["Position"], ns.inputs["Vector"])
z = math_(n_, l_, "ADD", sx.outputs["Z"], math_(n_, l_, "MULTIPLY", ns.outputs["Fac"], .55)); wn = n_.new("ShaderNodeTexNoise"); wn.noise_dimensions = "1D"; wn.inputs["Scale"].default_value = 5.5; wn.inputs["Detail"].default_value = 6; l_.new(z, wn.inputs["W"]); cr = n_.new("ShaderNodeValToRGB"); e = cr.color_ramp; e.elements[0].position = .28; e.elements[0].color = (.045, .032, .026, 1); e.elements[1].position = .74; e.elements[1].color = (.36, .27, .19, 1)
for p, c in ((.40, (.13, .085, .060, 1)), (.50, (.24, .15, .095, 1)), (.60, (.15, .125, .11, 1))): q = e.elements.new(p); q.color = c
l_.new(wn.outputs["Fac"], cr.inputs[0]); LINE = n_.new("ShaderNodeValue"); dz = math_(n_, l_, "ABSOLUTE", math_(n_, l_, "SUBTRACT", z, -.62)); lm = math_(n_, l_, "MULTIPLY", math_(n_, l_, "LESS_THAN", dz, .030), LINE.outputs[0]); mixc = n_.new("ShaderNodeMix"); mixc.data_type = "RGBA"; l_.new(lm, mixc.inputs[0]); l_.new(cr.outputs[0], mixc.inputs[6]); mixc.inputs[7].default_value = (1.0, .16, .03, 1); l_.new(mixc.outputs[2], sb.inputs["Base Color"]); sb.inputs["Emission Color"].default_value = (1, .22, .05, 1)
SL = n_.new("ShaderNodeValue"); heat = n_.new("ShaderNodeMapRange"); heat.inputs["From Min"].default_value = -2.6; heat.inputs["From Max"].default_value = .4; heat.inputs["To Min"].default_value = 1.4; heat.inputs["To Max"].default_value = .15; l_.new(sx.outputs["Z"], heat.inputs["Value"]); l_.new(math_(n_, l_, "ADD", math_(n_, l_, "MULTIPLY", lm, .55), math_(n_, l_, "MULTIPLY", math_(n_, l_, "MULTIPLY", SL.outputs[0], heat.outputs[0]), wn.outputs["Fac"])), sb.inputs["Emission Strength"])

WATER, wt, wn_, wl, wb = nodes("water"); wb.inputs["Base Color"].default_value = (.016, .115, .135, 1); wb.inputs["Roughness"].default_value = .07; w2 = wn_.new("ShaderNodeTexNoise"); w2.inputs["Scale"].default_value = 5; w2.noise_dimensions = "4D"; wbp = wn_.new("ShaderNodeBump"); wbp.inputs["Strength"].default_value = .10; wbp.inputs["Distance"].default_value = .04; wl.new(w2.outputs["Fac"], wbp.inputs["Height"]); wl.new(wbp.outputs[0], wb.inputs["Normal"])
ICE, it, in_, il, ib = nodes("ice"); ib.inputs["Base Color"].default_value = (.62, .80, .90, 1); ib.inputs["Roughness"].default_value = .32; ib.inputs["Subsurface Weight"].default_value = .0; igeo = in_.new("ShaderNodeNewGeometry"); isx = in_.new("ShaderNodeSeparateXYZ"); il.new(igeo.outputs["Position"], isx.inputs[0]); ino = in_.new("ShaderNodeTexNoise"); ino.inputs["Scale"].default_value = .9; ino.inputs["Detail"].default_value = 3; il.new(igeo.outputs["Position"], ino.inputs["Vector"]); iv = in_.new("ShaderNodeTexVoronoi"); iv.feature = "DISTANCE_TO_EDGE"; iv.inputs["Scale"].default_value = 1.15; ivm = in_.new("ShaderNodeVectorMath"); ivm.operation = "MULTIPLY_ADD"; ivm.inputs[1].default_value = (2.6, .8, .6); il.new(ino.outputs["Color"], ivm.inputs[0]); il.new(igeo.outputs["Position"], ivm.inputs[2]); il.new(ivm.outputs[0], iv.inputs["Vector"]); icr = in_.new("ShaderNodeValToRGB"); icr.color_ramp.elements[0].position = .0; icr.color_ramp.elements[0].color = (.16, .42, .58, 1); icr.color_ramp.elements[1].position = .035; icr.color_ramp.elements[1].color = (.74, .85, .92, 1); il.new(iv.outputs["Distance"], icr.inputs[0]); il.new(icr.outputs[0], ib.inputs["Base Color"])

WALL, bt, bn2, bl, bb = nodes("wall"); LIT = bn2.new("ShaderNodeValue"); oc = bn2.new("ShaderNodeTexCoord"); os_ = bn2.new("ShaderNodeSeparateXYZ"); bl.new(oc.outputs["Object"], os_.inputs[0]); oi = bn2.new("ShaderNodeObjectInfo"); nrm = bn2.new("ShaderNodeSeparateXYZ"); bl.new(oc.outputs["Normal"], nrm.inputs[0])
u = math_(bn2, bl, "DIVIDE", math_(bn2, bl, "ADD", os_.outputs["X"], os_.outputs["Y"]), .040); v = math_(bn2, bl, "DIVIDE", os_.outputs["Z"], .050); cu, cv_ = math_(bn2, bl, "FLOOR", u), math_(bn2, bl, "FLOOR", v); fu, fv = math_(bn2, bl, "FRACT", u), math_(bn2, bl, "FRACT", v)
inside = math_(bn2, bl, "MULTIPLY", math_(bn2, bl, "LESS_THAN", math_(bn2, bl, "ABSOLUTE", math_(bn2, bl, "SUBTRACT", fu, .5)), .29), math_(bn2, bl, "LESS_THAN", math_(bn2, bl, "ABSOLUTE", math_(bn2, bl, "SUBTRACT", fv, .5)), .27)); inside = math_(bn2, bl, "MULTIPLY", inside, math_(bn2, bl, "LESS_THAN", math_(bn2, bl, "ABSOLUTE", nrm.outputs["Z"]), .5))
co = bn2.new("ShaderNodeCombineXYZ"); bl.new(cu, co.inputs[0]); bl.new(cv_, co.inputs[1]); bl.new(math_(bn2, bl, "MULTIPLY", oi.outputs["Random"], 91.7), co.inputs[2]); wh = bn2.new("ShaderNodeTexWhiteNoise"); bl.new(co.outputs[0], wh.inputs["Vector"]); on = math_(bn2, bl, "MULTIPLY", inside, math_(bn2, bl, "LESS_THAN", wh.outputs["Value"], LIT.outputs[0])); hs = bn2.new("ShaderNodeHueSaturation"); hs.inputs["Color"].default_value = (1, .56, .22, 1); bl.new(math_(bn2, bl, "ADD", .47, math_(bn2, bl, "MULTIPLY", oi.outputs["Random"], .06)), hs.inputs["Hue"])
wc = bn2.new("ShaderNodeMix"); wc.data_type = "RGBA"; bl.new(inside, wc.inputs[0]); wvar = bn2.new("ShaderNodeMix"); wvar.data_type = "RGBA"; bl.new(oi.outputs["Random"], wvar.inputs[0]); wvar.inputs[6].default_value = (.40, .37, .33, 1); wvar.inputs[7].default_value = (.27, .22, .19, 1); bl.new(wvar.outputs[2], wc.inputs[6]); wc.inputs[7].default_value = (.05, .055, .065, 1); bl.new(wc.outputs[2], bb.inputs["Base Color"]); bl.new(hs.outputs[0], bb.inputs["Emission Color"]); bl.new(math_(bn2, bl, "MULTIPLY", on, 3.0), bb.inputs["Emission Strength"]); bb.inputs["Roughness"].default_value = .8

BARK = plain("bark", (.075, .052, .038)); WOOD = plain("wood", (.20, .13, .075)); LEAF = plain("leaf", (.085, .17, .035), vary=.35)
KINDS = [[plain(f"k{i}{j}", c, vary=.35) for j, c in enumerate(cs)] for i, cs in enumerate((((.56, .20, .025), (.46, .085, .02), (.50, .34, .04), (.13, .16, .035)), ((.045, .11, .03), (.075, .15, .035), (.035, .085, .04), (.10, .15, .04)), ((.42, .035, .045), (.02, .20, .19), (.50, .16, .05), (.20, .06, .26))))]
FLOWER = [plain("fl0", (.9, .55, .15), emit=(1, .55, .18), power=2.6), plain("fl1", (.4, .5, 1), emit=(.35, .6, 1), power=3.2)]

# ------------------------------------------------------------------ geometry
def obj(name, v, f, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], f); me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def link(me, mat_, loc, rz=0.0, sc=(1, 1, 1)):
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler = (0, 0, rz); o.scale = sc; S.collection.objects.link(o); o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = mat_; return o
idx = np.arange(N * N).reshape(N, N); quads = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4).tolist()
ground = obj("ground", np.stack([gx, gy, gx * 0], -1).reshape(-1, 3), quads, GROUND); ground.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
border = np.concatenate([idx[:, 0], idx[-1, 1:], idx[-2::-1, -1], idx[0, -2:0:-1]]); nb = len(border); bxy = np.stack([gx, gy], -1).reshape(-1, 2)[border]
def wall(name, m): return obj(name, np.concatenate([np.c_[bxy, np.zeros(nb)], np.c_[bxy, np.full(nb, BOTTOM)]]), [(i, i + nb, (i + 1) % nb + nb, (i + 1) % nb) for i in range(nb)], m, False)
side = wall("side", SIDE); base = obj("base", [(-B, -B, BOTTOM), (B, -B, BOTTOM), (B, B, BOTTOM), (-B, B, BOTTOM)], [(0, 1, 2, 3)], SIDE, False)
water = obj("water", [(-B, -B, 0), (B, -B, 0), (B, B, 0), (-B, B, 0)], [(0, 1, 2, 3)], WATER); wside = wall("wside", WATER)
ice = obj("ice", np.stack([gx, gy, gx * 0], -1).reshape(-1, 3), quads, ICE); iside = wall("iside", ICE)
def blob(seed, r=1.0, sub=2, jit=.16, flat=1.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r); o = bpy.context.object; q = random.Random(seed)
    for p in o.data.vertices: k = 1 + q.uniform(-jit, jit); p.co *= k; p.co.z *= flat
    o.data.materials.append(LEAF); me = o.data; bpy.data.objects.remove(o); return me
def cyl(r0, r1, h, n=7): return [(r * math.cos(6.2832 * i / n), r * math.sin(6.2832 * i / n), zz) for r, zz in ((r0, 0), (r1, h)) for i in range(n)], [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
def joined(parts, name):
    v, f = [], []
    for me, loc, sc in parts:
        o = len(v); v += [(p.co.x * sc[0] + loc[0], p.co.y * sc[1] + loc[1], p.co.z * sc[2] + loc[2]) for p in me.vertices]; f += [tuple(i + o for i in p.vertices) for p in me.polygons]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(LEAF); return me
B0 = [blob(i) for i in range(4)]
ROUND = [joined([(B0[(i + k) % 4], (R.uniform(-.4, .4), R.uniform(-.4, .4), .95 + R.uniform(-.2, .5)), (R.uniform(.45, .65),) * 3) for k in range(5)], f"round{i}") for i in range(4)]
def cone(i): q = random.Random(i); v, f = [], []; [(lambda o, r, z0, h: (v.extend([(r * math.cos(6.2832 * k / 9) * q.uniform(.85, 1.1), r * math.sin(6.2832 * k / 9) * q.uniform(.85, 1.1), z0) for k in range(9)] + [(0, 0, z0 + h)]), f.extend([(o + k, o + (k + 1) % 9, o + 9) for k in range(9)])))(len(v), .52 - .13 * j, .25 + .42 * j, .75) for j in range(4)]; me = bpy.data.meshes.new(f"cone{i}"); me.from_pydata(v, [], f); me.materials.append(LEAF); return me
CONE = [cone(i) for i in range(3)]
UMB = [joined([(B0[i], (0, 0, 1.75), (1.05, 1.05, .26)), (B0[(i + 1) % 4], (.25, .1, 1.30), (.6, .6, .18)), (B0[(i + 2) % 4], (0, 0, .85), (.06, .06, .9))], f"umb{i}") for i in range(3)]
# city: blocks in a loose grid on the far bank, taller in the middle
city = []
for i in range(-22, 23):
    for j in range(0, 18):
        x, y = i * .235 + R.uniform(-.03, .03) + (.10 if j % 5 > 2 else 0), .55 + j * .24 + R.uniform(-.03, .03)
        if abs(x) > 4.75 or y > 4.7 or y - river(x) < .85 or i % 6 == 0 or j % 5 == 4 or R.random() < .16: continue
        c = math.exp(-((x - .9) ** 2 / 3.2 + (y - 2.5) ** 2 / 1.6)); h = R.uniform(.16, .34) + c * R.uniform(.05, .75) + (R.uniform(.7, 1.35) if c > .55 and R.random() < .30 else 0); a, b = R.uniform(.075, .105), R.uniform(.075, .105)
        v = [(sx_ * a, sy_ * b, zz) for zz in (-.35, h) for sx_, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = obj(f"b{len(city)}", v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], WALL, False); city.append((o, x, y, h, R.random(), R.uniform(-1, 1), R.uniform(-1, 1)))
cv, cf = cyl(.13, .012, .85, 4); spire = []
for x, y, k in ((-.9, 1.75, 1.0), (2.6, 1.9, .8)): o = obj("spire", [(p[0] * k, p[1] * k, p[2] * k + .42 * k) for p in cv] + [(a * .11 * k, b * .11 * k, zz * k) for zz in (-.3, .45) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], cf + [(8, 9, 13, 12), (9, 10, 14, 13), (10, 11, 15, 14), (11, 8, 12, 15)], WALL, False); city.append((o, x, y, .9, .99, .3, .2))
# the forest: three kinds share the same places
trees = []
for k in range(3800):
    x, y = R.uniform(-4.9, 4.9), R.uniform(-4.9, 4.9); s = R.uniform(.085, .185); d = [ROUND[k % 4] if R.random() < .8 else CONE[k % 3], CONE[k % 3] if R.random() < .7 else ROUND[k % 4], UMB[k % 3] if R.random() < .55 else ROUND[k % 4]]
    trees.append((link(d[0], KINDS[0][0], (x, y, 0), R.uniform(0, 6.28)), x, y, s, R.random(), d, R.randrange(4), R.random()))
FB = blob(9, 1, 1); flowers = [(link(FB, FLOWER[k % 2], (0, 0, 0)), R.uniform(-4.85, 4.85), R.uniform(-4.85, 4.85), R.uniform(.012, .030), R.random()) for k in range(700)]
# the lime tree and the bench
HX, HY = -2.75, -3.05; hero = []; tv, tf = [], []
def limb(p, d, l, r, dep):
    q = [p[i] + d[i] * l for i in range(3)]; n = 6; o = len(tv); ax = np.cross(d, (.3, .2, 1)); ax /= np.linalg.norm(ax) + 1e-9; ay = np.cross(d, ax)
    for c, rr in ((p, r), (q, r * .66)): tv.extend([tuple(c[i] + rr * (ax[i] * math.cos(6.2832 * k / n) + ay[i] * math.sin(6.2832 * k / n)) for i in range(3)) for k in range(n)])
    tf.extend([(o + k, o + (k + 1) % n, o + (k + 1) % n + n, o + k + n) for k in range(n)])
    if dep == 0: hero.append(tuple(q)); return
    if dep < 3: hero.append(tuple(q))
    for k in range(3): e_ = np.array(d) + np.array([R.uniform(-.85, .85), R.uniform(-.85, .85), R.uniform(-.15, .5)]); e_ /= np.linalg.norm(e_); limb(q, e_, l * R.uniform(.66, .82), r * .6, dep - 1)
limb((0, 0, -.1), (0, 0, 1), .42, .062, 4); LT = joined([(B0[k % 4], p, (R.uniform(.09, .15),) * 3) for k, p in enumerate(hero)], "limeleaves"); trunk = obj("trunk", tv, tf, BARK); crown = link(LT, LEAF, (HX, HY, 0))
def box(x0, x1, y0, y1, z0, z1): return [(x, y, zz) for zz in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
bv, bf = [], []
for b_ in ((-.17, .17, -.045, -.018, .085, .097), (-.17, .17, -.010, .017, .085, .097), (-.17, .17, .024, .046, .085, .097), (-.17, .17, -.062, -.052, .125, .150), (-.17, .17, -.070, -.060, .165, .190), (-.15, -.132, -.065, .046, -.05, .085), (.132, .15, -.065, .046, -.05, .085), (-.15, -.138, -.068, -.055, .08, .19), (.138, .15, -.068, -.055, .08, .19)):
    o = len(bv); bv += box(*b_); bf += [tuple(i + o for i in q) for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
bench = obj("bench", bv, bf, WOOD, False)

# ------------------------------------------------------------------ light and camera
W = bpy.data.worlds.new("w"); S.world = W; W.use_nodes = True; bg = W.node_tree.nodes["Background"]
def area(name, loc, size, look=(0, 0, 0)):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "DISK"; d.size = size; o = bpy.data.objects.new(name, d); S.collection.objects.link(o); o.location = loc; from mathutils import Vector; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
rig = bpy.data.objects.new("rig", None); S.collection.objects.link(rig); key = area("key", (-15, 7, 8.5), 3.0); rim = area("rim", (11, 13, 6), 7.0); fill = area("fill", (6, -16, 12), 12.0)
for o in (key, rim, fill): o.parent = rig; o.visible_glossy = False
W.cycles_visibility.camera = False
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 50; cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = .55
from mathutils import Vector

def hat(st_, c): return COLOUR[st_["col"]][c]
def apply(a, b, k, t, ang):
    """Set the whole block between state a and state b."""
    n = lambda q: lerp(a[q], b[q], k); kt = float(sm((k - .0) / 1.0))
    h = lerp(TERRAIN[a["land"]], TERRAIN[b["land"]], kt)
    if a["land"] != b["land"]: h = h + .10 * math.sin(math.pi * kt) * fine
    # ground colour changes as a moving front, not as a fade
    fr = sm((kt * 1.5 - .25 - (rn * .6 + fine * .4 - .5) * 1.0) / .28)[..., None]; c = lerp(np.array(COLOUR[a["col"]]), np.array(COLOUR[b["col"]]), fr) * (.62 + .76 * fine[..., None]); gxh, gyh = np.gradient(h, 10 / N); slope = np.hypot(gxh, gyh)[..., None]
    c = lerp(c, np.array((.17, .14, .115)) * (.7 + .6 * fine[..., None]), sm((slope - .75) / .7) * (0 if "ice" in (a["col"], b["col"]) else .8) * (1 if b["col"] not in ("dunes", "glass") else .15)); sn = n("snow"); c = lerp(c, np.array((.80, .84, .90)), (sm((h[..., None] - (2.6 - 2.2 * sn)) / .5) * sm((1.7 - slope) / .8) * min(1, sn * 1.6)))
    wet = sm((n("sea") + .10 - h[..., None]) / .10); c = lerp(c, c * .5 + np.array((.02, .03, .03)) * .5, wet * .8)
    ground.data.vertices.foreach_set("co", np.stack([gx, gy, h], -1).astype(np.float32).ravel()); ground.data.color_attributes["Col"].data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((N, N, 1))], -1).astype(np.float32).ravel()); ground.data.update()
    hb = h.reshape(-1)[border]; side.data.vertices.foreach_set("co", np.concatenate([np.c_[bxy, hb], np.c_[bxy, np.full(nb, BOTTOM)]]).astype(np.float32).ravel()); side.data.update()
    sea = n("sea"); water.location.z = sea; vis = sea > BOTTOM + .1 and sea > h.min(); water.hide_render = wside.hide_render = not vis; wside.data.vertices.foreach_set("co", np.concatenate([np.c_[bxy * 1.0004, np.maximum(hb, sea)], np.c_[bxy * 1.0004, hb]]).astype(np.float32).ravel()); wside.data.update(); w2.inputs["W"].default_value = t * .35
    LAVA.outputs[0].default_value = 5.0 * n("lava") ** 2; SL.outputs[0].default_value = .75 * n("lava") ** 2; SALT.outputs[0].default_value = lerp(a["col"] == "salt", b["col"] == "salt", k); LINE.outputs[0].default_value = n("line"); LIT.outputs[0].default_value = n("lit")
    I_ = n("ice"); ice.hide_render = iside.hide_render = I_ < .01
    if I_ >= .01:      # the glacier comes in from the far side and thickens behind its front
        front = lerp(6.2, -7.5, sm(I_ * 1.0)) + .7 * np.sin(gx * .9 + 1) * .6 + .5 * (rn - .5); d = np.clip((gy - front) / 4.5, 0, 1); th = 2.15 * np.sqrt(d) * (.92 + .16 * noise2(gx * .8, gy * .8, 9)) * (1 - .30 * hillm); top = np.maximum(h + .0, TERRAIN["valley"].mean() + .25) * 0 + h * .35 + th + .10; hi = np.where(d > 0, top, h - .3); hi = np.where(hi < h, h - .3, hi)
        ice.data.vertices.foreach_set("co", np.stack([gx, gy, hi], -1).astype(np.float32).ravel()); ice.data.update(); ib_ = hi.reshape(-1)[border]; iside.data.vertices.foreach_set("co", np.concatenate([np.c_[bxy * 1.0008, np.maximum(ib_, hb)], np.c_[bxy * 1.0008, np.minimum(ib_, hb)]]).astype(np.float32).ravel()); iside.data.update()
    at = lambda x, y: float(h[int(np.clip((x + B) / (2 * B) * (N - 1), 0, N - 1)), int(np.clip((y + B) / (2 * B) * (N - 1), 0, N - 1))])
    icetop = (lambda x, y: float(hi[int(np.clip((x + B) / (2 * B) * (N - 1), 0, N - 1)), int(np.clip((y + B) / (2 * B) * (N - 1), 0, N - 1))])) if I_ >= .01 else (lambda x, y: -9)
    sk, ct = n("sink"), n("city")
    for o, x, y, hh, r, tx, ty in city:
        q = float(sm((sk * 1.55 - r * .55) / 1.0)); gone = ct < .02 or q > .985; o.hide_render = gone
        if not gone: o.location = (x, y, at(x, y) - q * (hh + .02) * (.93 if r > .12 else .55)); o.rotation_euler = (tx * .22 * q, ty * .22 * q, 0)
    cov = {0: 0, 1: 0, 2: 0}; ta, tb = a["trees"], b["trees"]
    for o, x, y, s, r, meshes, cc, r2 in trees:
        ka, kb = a["kind"], b["kind"]; g0, g1 = (1.0 if r2 < ta else 0.0), (1.0 if r2 < tb else 0.0); w_ = float(sm((k * 1.7 - r * .7) / .45)); K = kb if (ka == kb or w_ > .5) and tb > 0 or ta == 0 else ka
        g = lerp(g0, g1, w_) if ka == kb or ta == 0 or tb == 0 else (g0 * float(sm(1 - 2 * w_)) if w_ < .5 else g1 * float(sm(2 * w_ - 1))); zz = at(x, y); off = zz < sea + .03 or g < .02 or icetop(x, y) > zz + .05 or (hero_on := (abs(x - HX) < .75 and abs(y - HY) < .6 and max(a["hero"], b["hero"]) > .1)); o.hide_render = bool(off)
        if not off:
            if o.data != meshes[K]: o.data = meshes[K]
            if o.material_slots[0].material != KINDS[K][cc]: o.material_slots[0].link = "OBJECT"; o.material_slots[0].material = KINDS[K][cc]
            o.location = (x, y, zz - .02); q = s * g * (1.0 if K < 2 else 1.25); o.scale = (q, q, q * 1.12)
    fl = n("flowers")
    for o, x, y, s, r in flowers:
        g = float(sm((fl * 1.6 - r * .6) / .5)); zz = at(x, y); o.hide_render = g < .03 or zz < sea + .02
        if not o.hide_render: o.location = (x, y, zz + s * 1.4); o.scale = (s * g,) * 3
    hz = at(HX, HY); H_ = n("hero"); trunk.hide_render = crown.hide_render = H_ < .03; trunk.location = crown.location = (HX, HY, hz); trunk.scale = (H_ * .92,) * 3; crown.scale = (H_ * .92,) * 3; bx, by = HX + .55, HY - .22; bench.hide_render = n("bench") < .05; bench.location = (bx, by, at(bx, by) - .06 * (1 - n("bench"))); bench.rotation_euler = (0, 0, .12)
    su, wa, sky = n("sun"), n("warm"), n("sky"); wa1 = min(1.0, wa); key.data.energy = 2350 * su; key.data.color = (1.0, lerp(.93, .50, wa1) * (1 if wa <= 1 else 1 / (1 + .8 * (wa - 1))), lerp(.86, .22, wa1) * (1 if wa <= 1 else 1 / (1 + 1.6 * (wa - 1)))); key.location = (-15, 7, lerp(11.5, 5.2, wa1)); key.rotation_euler = (Vector((0, 0, 0)) - key.location).to_track_quat("-Z", "Y").to_euler()
    rim.data.energy = 900 * sky; rim.data.color = (.55, .70, 1.0); fill.data.energy = 1100 * sky; fill.data.color = (.70, .80, 1.0); bg.inputs[0].default_value = (.30, .42, .70, 1); bg.inputs[1].default_value = .10 * sky + .03
    an = math.radians(ang); d_ = 31.0; el = math.radians(27); cam.location = (d_ * math.cos(el) * math.sin(an), -d_ * math.cos(el) * math.cos(an), d_ * math.sin(el) - .3); tgt = Vector((0, 0, -.85)); cam.rotation_euler = (tgt - cam.location).to_track_quat("-Z", "Y").to_euler(); cam.data.dof.focus_distance = d_ - 2.0; rig.rotation_euler = (0, 0, an * .85 + math.radians(38))

C = S.cycles; S.render.engine = "CYCLES"; C.device = "CPU"; C.samples = SPP; C.use_adaptive_sampling = True; C.adaptive_threshold = .04; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.max_bounces = 4; C.diffuse_bounces = 2; C.glossy_bounces = 2; C.sample_clamp_indirect = 4; S.render.use_persistent_data = True; S.render.resolution_x = RW; S.render.resolution_y = RW * 9 // 16; S.render.film_transparent = False; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "8"; S.render.threads_mode = "FIXED"; S.render.threads = opt("--threads", 4)
sec, a0, a1, path = SHOTS[SHOT]; os.makedirs(OUT, exist_ok=True); frames = [int(x) for x in ONLY.split(",")] if ONLY else range(int(sec * FPS) + 1)
for i in frames:
    f = f"{OUT}/{i:04d}.png"
    if os.path.exists(f): continue
    t = i / FPS; j = max(0, max((q for q in range(len(path)) if path[q][0] <= t), default=0)); j = min(j, len(path) - 2); (ta, sa), (tb, sb_) = path[j], path[j + 1]; k = float(np.clip((t - ta) / (tb - ta), 0, 1)); q0 = time.time()
    apply(STATES[sa], STATES[sb_], k, t, lerp(a0, a1, t / sec)); S.render.filepath = f + ".tmp.png"; bpy.ops.render.render(write_still=True); os.replace(f + ".tmp.png", f); print("FRAME", SHOT, i, round(time.time() - q0, 1), "s", flush=True)
