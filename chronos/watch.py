"""The traveller's watch, worn over the gauntlet of an expedition glove. Everything modelled from scratch (hand form: Blender Studio CC0 base mesh, re-posed and turned into a glove).
Watch space: metres, origin = dial centre, +Z out of the face, +Y = 12 o'clock, +X = crown / hand side.  The rig is static; the *camera and sky* move around it, so plates can be reprojected exactly.
Parts that move get an id in the 'sway' AOV: 1 bezel, 2 activation key, 3.. gears."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Matrix
import watchpose as WP
mm = .001; HBM = SP + '/dl/hbm/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'; FONT = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
def part(m, k): add_aov(m, 'sway', k / 16.); return m
def metal(n, c, rough, aniso=None, scale=900, bmp=.06, k=0, dirt=0.):
    """machined metal: fine directional brushing, micro-scratches, slightly worn"""
    m, g, b = new_mat(n); P = g('ShaderNodeTexCoord').outputs['Object']; b.inputs['Metallic'].default_value = 1
    if aniso == 'ring': s = g('ShaderNodeSeparateXYZ', {0: P}); v = g('ShaderNodeCombineXYZ', {0: g.m('SQRT', g.m('ADD', g.m('MULTIPLY', s.outputs[0], s.outputs[0]), g.m('MULTIPLY', s.outputs[1], s.outputs[1]))), 1: g.m('MULTIPLY', s.outputs[2], 1.), 2: 0.}).outputs[0]; n1 = g.noise(v, 9000, 3, .7)
    elif aniso: n1 = g.noise(g('ShaderNodeMapping', {'Vector': P, 'Scale': aniso}).outputs[0], scale * 8, 3, .7)
    else: n1 = g.noise(P, scale * 4, 4, .6)
    sc = g.noise(g('ShaderNodeMapping', {'Vector': P, 'Scale': (1, 14, 3), 'Rotation': (0, 0, .7)}).outputs[0], 700, 4, .7); g.set(b, 'Base Color', g.mix(g.ramp(g.noise(P, 220, 5, .65), [(.4, 0), (.8, .30 + dirt)]), c, tuple(q * .62 for q in c))); g.set(b, 'Roughness', g.m('ADD', rough - .05, g.m('ADD', g.m('MULTIPLY', n1, .10), g.m('MULTIPLY', g.ramp(sc, [(.60, 0), (.72, 1)]), .10)))); g.set(b, 'Normal', bump(g, g.m('ADD', n1, g.m('MULTIPLY', g.ramp(sc, [(.62, 0), (.70, 1)]), .6)), bmp, .00003)); return part(m, k) if k else m
def obj(name, v, f, m, bev=0., smooth=True, seg=2):
    o = mesh(name, v, f, m, smooth=smooth); link(o)
    if bev: d = o.modifiers.new('b', 'BEVEL'); d.width = bev; d.segments = seg; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(35); d.harden_normals = False
    if smooth: e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(38)
    return o
def lathe(name, prof, m, n=300, c=(0, 0), rf=None, bev=0.):
    """prof: [(r, z)] in mm; rf(theta, r, z)->r modulation (knurling)"""
    p = np.array(prof, float) * mm; a = np.linspace(0, 2 * np.pi, n, endpoint=False); R = np.repeat(p[:, :1], n, 1); R = R if rf is None else rf(a[None], R / mm, p[:, 1:] / mm) * mm; v = np.stack([c[0] * mm + R * np.cos(a), c[1] * mm + R * np.sin(a), np.repeat(p[:, 1:], n, 1)], -1).reshape(-1, 3); k = len(p); i = (np.arange(k - 1)[:, None] * n + np.arange(n)[None]).ravel(); j = (np.arange(k - 1)[:, None] * n + (np.arange(n)[None] + 1) % n).ravel(); return obj(name, v, np.stack([i, j, j + n, i + n], 1), m, bev)
def bx(name, c, h, m, rz=0., bev=.25, rx=0., seg=3):
    h = np.array(h) * mm; v = np.array([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) * h; f = np.array([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); o = obj(name, v, f, m, bev * mm, seg=seg); o.location = np.array(c) * mm; o.rotation_euler = (rx, 0, rz); return o
def extr(name, P, z0, z1, m, bev=.06, holes=()):
    """extruded 2-D outline (mm) with holes"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    for q in [P, *holes]: s = cu.splines.new('POLY'); s.points.add(len(q) - 1); [setattr(s.points[i], 'co', (*(np.array(w) * mm), 0, 1)) for i, w in enumerate(q)]; s.use_cyclic_u = True
    cu.extrude = (z1 - z0) / 2 * mm; cu.bevel_depth = bev * mm; cu.bevel_resolution = 2; cu.offset = -bev * mm; o = bpy.data.objects.new(name, cu); link(o); cu.materials.append(m); o.location = (0, 0, (z0 + z1) / 2 * mm); return o
def circ(r, n=64, c=(0, 0), a0=0.): a = np.linspace(0, 2 * np.pi, n, endpoint=False) + a0; return np.c_[c[0] + r * np.cos(a), c[1] + r * np.sin(a)]
def gear(name, r, teeth, c, z, m, hub, spokes=5, th=.35):
    a = np.linspace(0, 2 * np.pi, teeth * 8, endpoint=False); q = np.mod(a * teeth / 2 / np.pi, 1); rr = r + .34 * np.interp(q, [0, .12, .30, .50, .62, 1], [0, .6, 1, 1, .6 * .5, 0]); H_ = []
    for k in range(spokes): b = np.linspace(k * 2 * np.pi / spokes + .22, (k + 1) * 2 * np.pi / spokes - .22, 14); H_.append(np.r_[np.c_[np.cos(b), np.sin(b)] * (r - .62), np.c_[np.cos(b[::-1]), np.sin(b[::-1])] * r * .36])
    o = extr(name, np.c_[rr * np.cos(a), rr * np.sin(a)], 0, th, m, .03, H_); o.location = (c[0] * mm, c[1] * mm, z * mm); lathe(name + 'h', [(0, z + th + .5), (r * .20, z + th + .5), (r * .24, z + th + .4), (r * .24, z + th)], hub, 40, c); return o
def text(s, size, loc, rz, m, z, th=.05):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = s; cu.size = size * mm; cu.extrude = th * mm; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.font = bpy.data.fonts.load(FONT, check_existing=True); o = bpy.data.objects.new('t', cu); link(o); cu.materials.append(m); o.location = (loc[0] * mm, loc[1] * mm, z * mm); o.rotation_euler = (0, 0, rz); return o
def gear_layout(): return [(3, 2.75, 24, 17.7, 126), (4, 1.95, 18, 18.0, 142.5), (5, 2.6, 24, 17.75, 159), (6, 2.0, 18, 18.0, 175.5), (7, 2.5, 22, 17.8, 189), (8, 2.75, 24, 17.7, 313), (9, 2.1, 18, 18.0, 330), (10, 2.55, 22, 17.75, 346.5), (11, 1.9, 16, 18.0, 2), (12, 2.3, 20, 17.9, 16), (13, 2.6, 24, 17.75, 61)]
def build_watch():
    ti = metal('ti', (.60, .585, .56), .30, (1, 60, 1)); tir = metal('ti_ring', (.62, .605, .58), .24, 'ring', bmp=.04); pol = metal('polished', (.78, .77, .75), .09, bmp=.012); dlc = metal('dlc', (.085, .088, .095), .30, 'ring', k=1); dlc0 = metal('dlc0', (.075, .078, .085), .34, dirt=.1); gold = metal('rose', (.86, .56, .38), .20, 'ring'); brass = metal('brass', (.83, .66, .36), .24, 'ring')
    lume, g, b = new_mat('lume'); g.set(b, 'Base Color', (.78, .84, .80, 1)); b.inputs['Roughness'].default_value = .5; ink, g, b = new_mat('ink'); g.set(b, 'Base Color', (.80, .80, .78, 1)); b.inputs['Roughness'].default_value = .45; part(ink, 1); lumb = lume.copy(); part(lumb, 1)
    dark, g, b = new_mat('dark'); g.set(b, 'Base Color', (.012, .013, .015, 1)); b.inputs['Roughness'].default_value = .42; ruby, g, b = new_mat('ruby'); g.set(b, 'Base Color', (.55, .015, .05, 1)); b.inputs['Roughness'].default_value = .05; b.inputs['Coat Weight'].default_value = 1.
    scr, g, b = new_mat('screen'); g.set(b, 'Base Color', (.004, .005, .006, 1)); b.inputs['Roughness'].default_value = .08
    # mid-case with guards, sculpted flanks
    a = np.linspace(0, 2 * np.pi, 360, endpoint=False); dg = np.degrees(a); ang = lambda c, w: np.exp(-(((dg - c + 180) % 360 - 180) / w) ** 4); out = 25.6 + 3.6 * ang(0, 17) + 5.0 * ang(315, 13) + 1.5 * ang(45, 13) + 1.5 * ang(180, 24); C2 = lambda d: np.c_[(out + d) * np.cos(a), (out + d) * np.sin(a)]
    extr('case', C2(0), -8.0, -1.4, ti, .45, [circ(19.8, 200)]); extr('case_lo', C2(-1.6), -10.4, -7.8, pol, .4); extr('case_line', C2(-.35), -5.1, -4.6, dlc0, .05); extr('case_top', C2(-.9), -1.5, -.9, pol, .22, [circ(21.6, 200)])
    for sx in (-1, 1):
        for sy in (-1, 1): o = bx('lug', (sx * 12.6, sy * 27.2, -5.0), (2.5, 6.0, 2.9), ti, 0, .7, rx=-sy * .36, seg=4); bx('lugp', (sx * 15.15, sy * 27.6, -5.3), (.16, 4.6, 1.6), pol, 0, .1, rx=-sy * .36); lathe('scr', [(0, 0), (1.05, 0), (1.15, -.1), (1.15, -.6)], pol, 40).location = (sx * 12.6 * mm, sy * 25.6 * mm, -1.72 * mm)
    for th in (200, 160, 180, 62, 78, 102, 118, 242, 258, 282): t = math.radians(th); r_ = float(np.interp(th, dg, out)); o = bx('vent', (r_ * math.cos(t), r_ * math.sin(t), -3.1), (.25, .95, .42), dlc0, t, .12)
    # bezel: 72-tooth knurl, graduated, rotates
    kn = lambda A, r, z: r + .42 * np.clip(np.cos(A * 72) * 1.7, -1, 1) * np.exp(-((z + .1) / 1.05) ** 4) * (r > 24.3); lathe('bezel', [(21.35, -.4), (21.35, 1.25), (21.55, 1.55), (22.2, 1.72), (23.7, 1.52), (24.35, 1.12), (24.7, .75), (24.8, .3), (24.8, -.5), (24.6, -.85), (23.5, -.9)], dlc, 2160, rf=kn)
    for k in range(72): t = k * math.pi / 36; lg = k % 6 == 0; bx('tk', (22.95 * math.cos(t), 22.95 * math.sin(t), 1.615), (.58 if lg else .33, .085 if lg else .05, .03), lumb if lg else ink, t, .01, seg=1)
    # rehaut: logarithmic scale of time, 10 years .. 10 billion
    lathe('rehaut', [(21.35, .6), (19.35, -.95), (19.25, -1.3)], dlc0); lab = ['10', '100', '1K', '10K', '100K', '1M', '10M', '100M', '1G', '10G']
    for i, s in enumerate(lab): t = math.radians(225 - i * 30); q = text(s, 1.5, (20.35 * math.cos(t), 20.35 * math.sin(t)), t - math.pi / 2, ink2(), -.10, .02); lo = math.sin(t) < -.3; q.rotation_euler = (Matrix.Rotation(t - math.pi / 2 + (math.pi if lo else 0), 4, 'Z') @ Matrix.Rotation(-.60 if lo else .60, 4, 'X')).to_euler()
    for i in range(0, 91):
        d = i % 10; t = math.radians(225 - (i // 10 * 30 + 30 * math.log10(d + 1e-9 if d else 1) if d else i // 10 * 30)); 
        if i == 90 or d != 0: bx('rt', (19.72 * math.cos(t), 19.72 * math.sin(t), -.62), (.22, .03, .02), lume, t, .004, seg=1)
    # open-worked movement ring
    lathe('floor', [(19.3, -3.6), (14.6, -3.6)], metal('floor', (.13, .13, .135), .36, (40, 1, 1), dirt=.3), 120); lathe('wall', [(19.3, -1.25), (19.3, -3.6)], dlc0, 200); pl = metal('plate', (.235, .24, .25), .27, (1, 50, 1)); 
    for a0, a1 in ((200, 301), (26, 50), (72, 114)):
        b_ = np.radians(np.linspace(a0, a1, 40)); ri, ro = 15.5, 19.0; P = np.r_[np.c_[np.cos(b_), np.sin(b_)] * ro, np.c_[np.cos(b_[::-1]), np.sin(b_[::-1])] * ri]; H_ = [circ(.62, 24, (17.3 * math.cos(math.radians(c)), 17.3 * math.sin(math.radians(c)))) for c in np.arange(a0 + 7, a1 - 5, 13)]; extr('bridge', P, -2.5, -1.75, pl, .12, H_)
        for c in np.arange(a0 + 7, a1 - 5, 13): cc = (17.3 * math.cos(math.radians(c)), 17.3 * math.sin(math.radians(c))); lathe('jw', [(0, -2.05), (.25, -1.98), (.45, -2.05), (.5, -2.2)], ruby, 32, cc); lathe('jr', [(.5, -1.9), (.56, -1.68), (.66, -1.66), (.72, -1.74)], gold, 40, cc)
    for i, (pid, r, n, R, th) in enumerate(gear_layout()): t = math.radians(th); m = part((gold if i % 2 else brass).copy(), pid); gear(f'g{pid}', r - .34, n, (R * math.cos(t) * .965, R * math.sin(t) * .965), -3.15 + .55 * (i % 2), m, pol)
    # display
    lathe('disp_ring', [(14.3, -1.35), (14.5, -1.0), (14.95, -.92), (15.25, -1.1), (15.3, -3.6)], pol, 260); lathe('disp', [(0, -1.3), (14.35, -1.3)], scr, 128)
    gl = bpy.data.materials.new('crystal'); gl.use_nodes = True; gl.node_tree.nodes.clear(); g = N(gl.node_tree); fr = g('ShaderNodeFresnel', {'IOR': 1.42}).outputs[0]; lp = g('ShaderNodeLightPath').outputs['Is Camera Ray']; mxs = g('ShaderNodeMixShader', {0: g.m('MULTIPLY', g.m('MULTIPLY', fr, .55), lp), 1: g('ShaderNodeBsdfTransparent'), 2: g('ShaderNodeBsdfGlossy', {'Roughness': .0, 'Color': (.93, .97, 1, 1)})}); g('ShaderNodeOutputMaterial', {'Surface': mxs})
    rr = np.linspace(0, 21.3, 26); lathe('crystal', [(r, 1.35 + 1.25 * (1 - (r / 21.3) ** 2)) for r in rr], gl, 160)
    # crown, pusher, activation key
    for nm, th, r0, L_, r in (('crown', 0, 28.9, 5.2, 3.1), ('push', 45, 27.0, 3.4, 1.9)):
        t = math.radians(th); kn2 = (lambda A, R, z: R + .16 * np.cos(A * 30) * (R > 2.9)) if nm == 'crown' else None; o = lathe(nm, [(0, L_), (r * .72, L_), (r * .86, L_ - .22), (r, L_ - .6), (r, .7), (r * .9, .5), (r * .75, .4), (r * .75, -2)], tir if nm == 'push' else ti, 240, rf=kn2); o.rotation_euler = (0, math.pi / 2, 0); o.matrix_world = Matrix.Rotation(t, 4, 'Z') @ Matrix.Translation((r0 * mm, 0, -4.4 * mm)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    kx, ky = 27.3 * math.cos(math.radians(315)), 27.3 * math.sin(math.radians(315)); lathe('keyrim', [(2.75, -1.6), (2.75, -.35), (2.95, -.12), (3.3, -.12), (3.5, -.4), (3.5, -1.2)], pol, 120, (kx, ky)); km = part(metal('key', (.52, .50, .48), .26, 'ring'), 2); o = lathe('key', [(0, .55), (.8, .57), (1.7, .72), (2.1, .70), (2.3, .5), (2.35, -1.)], km, 120); o.location = (kx * mm, ky * mm, 0); e1, g, b = new_mat('ledkey'); g.set(b, 'Emission Color', (.35, .85, 1, 1)); b.inputs['Emission Strength'].default_value = 0; b.inputs['Base Color'].default_value = (.5, .6, .62, 1); lathe('keyled', [(2.38, -.5), (2.72, -.5)], e1, 90, (kx, ky))
    return dict(led=e1)
_ink = [None]
def ink2():
    if _ink[0] is None: m, g, b = new_mat('ink2'); g.set(b, 'Base Color', (.82, .82, .80, 1)); b.inputs['Roughness'].default_value = .5; _ink[0] = m
    return _ink[0]
def bracelet(pth, m1, m2):
    """articulated titanium links along a wrist-hugging curve, both sides"""
    for sy in (-1, 1):
        P = np.array(pth) * mm; d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; s = 0.
        for k in range(15):
            a, b_ = [np.array([np.interp(q, d, P[:, i]) for i in (0, 1)]) for q in (s, s + 6.1 * mm)]; c = (a + b_) / 2; an = math.atan2(b_[1] - a[1], b_[0] - a[0]); w = 10.9 - min(k, 7) * .13
            for x, hw, m in ((-w * .70, w * .29, m1), (w * .70, w * .29, m1), (0, w * .385, m2)): o = bx('link', (0, 0, 0), (hw, 2.86 if m is m1 else 2.55, 1.35 if m is m1 else 1.55), m, 0, .5, seg=3); o.matrix_world = Matrix.Translation((x * mm, sy * c[0], c[1])) @ Matrix.Rotation(sy * an if sy > 0 else math.pi - an, 4, 'X') @ Matrix.Translation((0, 0, 0))
            s += 6.1 * mm
# ------------------------------------------------------------------ glove and sleeve
FING = dict(thumb=((.062, .020), (.088, -.045)), index=((.0378, -.0974), (.0537, -.187)), middle=((.0138, -.1077), (.0186, -.2007)), ring=((-.0138, -.1043), (-.0117, -.189)), pinky=((-.033, -.087), (-.050, -.159)))
def hand_verts(curl):
    """CC0 realistic right hand, multires level 1, fingers flexed about their joints with smooth weights"""
    with bpy.data.libraries.load(HBM) as (f, t): t.objects = ['Hand  - Realistic']
    o = t.objects[0]; link(o); o.location = (0, 0, 0); o.modifiers[0].levels = 1; o.modifiers[0].render_levels = 1; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); n = len(me.vertices); v = np.empty(n * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); F = [list(p.vertices) for p in me.polygons]
    names = list(FING); D = []
    for k in names: (x0, z0), (x1, z1) = FING[k]; a, b_ = np.array([x0, z0]), np.array([x1, z1]); q = v[:, [0, 2]]; L_ = np.linalg.norm(b_ - a); u = (b_ - a) / L_; s = (q - a) @ u; D.append((np.abs((q - a) @ [-u[1], u[0]]) + 3 * np.maximum(-s - .012, 0), s / L_))
    own = np.argmin([d[0] for d in D], 0); out = v.copy()
    for i, k in enumerate(names):
        if k not in curl: continue
        (x0, z0), (x1, z1) = FING[k]; a, b_ = np.array([x0, 0, z0]), np.array([x1, 0, z1]); ax_ = (b_ - a) / np.linalg.norm(b_ - a); L_ = np.linalg.norm(b_ - a); hinge = np.cross(ax_, [0, 1, 0]); hinge /= np.linalg.norm(hinge); idx = np.where((own == i) & (D[i][1] > -.22))[0]
        if k == 'thumb': hinge = np.array([.35, -.5, -.8]); hinge /= np.linalg.norm(hinge)
        for (sj, an) in reversed(list(zip((.0, .46, .74) if k != 'thumb' else (.1, .6), curl[k]))):       # distal joints first
            s = D[i][1][idx]; w = sst(sj - .13, sj + .13, s)[:, None]; mid = np.abs(s - sj) < .09; cy = v[idx[mid], 1].mean() if mid.any() else 0.; c = a + ax_ * L_ * sj + np.array([0, cy, 0]); th = np.radians(an) * w; p = out[idx] - c; co, si = np.cos(th), np.sin(th); out[idx] = c + p * co + np.cross(np.broadcast_to(hinge, p.shape), p) * si + hinge * (p @ hinge)[:, None] * (1 - co)
    return v, out, F, own, D
def hide(g, P, tid, size, tint, sat, val, rough, bs, sheen=.18):
    c, r, h = pbr(g, tid, size, box=True, vec=P, detile=False, sat=sat, val=val, tint=tint); wr = g.noise(g('ShaderNodeMapping', {'Vector': P, 'Scale': (1., 1., 3.2)}).outputs[0], 75, 6, .62); fold = g.ramp(wr, [(.36, 0), (.46, .8), (.6, 1)]); b = g('ShaderNodeBsdfPrincipled', {'Base Color': g.mix(1., c, g.ramp(fold, [(0, .55), (1, 1.)]), 'MULTIPLY'), 'Roughness': g.m('ADD', rough, g.m('MULTIPLY', g.m('SUBTRACT', r, .5), .35))}); b.inputs['Sheen Weight'].default_value = sheen; return b, g.m('ADD', g.m('MULTIPLY', h, bs * .6), g.m('MULTIPLY', fold, .9))
def glove_mat():
    """charcoal goat leather with conductive textile on palm and fingertips; the panel edge is turned and slightly proud"""
    m, g, b0 = new_mat('glove'); P = g('ShaderNodeTexCoord').outputs['Object']; k = g('ShaderNodeAttribute', attribute_name='grip').outputs['Fac']; f = g.ramp(k, [(.497, 0), (.503, 1)]); a, ha = hide(g, P, 'brown_leather', .065, (.27, .265, .27), .10, .52, .50, .8); t, ht = hide(g, P, 'denim_fabric_04', .035, (1., .94, .82), .12, 1.35, .80, 1.3, .3); edge = g.ramp(k, [(.44, 0), (.485, 1), (.5, 1), (.506, 0)]); h = g.m('ADD', g.m('ADD', g.m('MULTIPLY', ha, g.m('SUBTRACT', 1., f)), g.m('MULTIPLY', ht, f)), g.m('MULTIPLY', edge, 1.2)); n = bump(g, h, .75, .0011); g.set(a, 'Normal', n); g.set(t, 'Normal', n); g.set(next(q for q in g.n if q.type == 'OUTPUT_MATERIAL'), 'Surface', g('ShaderNodeMixShader', {0: f, 1: a, 2: t}).outputs[0]); return m
def glove(name, X, F, own, D, v0):
    sN = np.stack([d[1] for d in D], 1); s_ = sN[np.arange(len(v0)), own]; tip_ = np.where(own == 0, (s_ - .74) / .5 + .5, (s_ - .775) / .5 + .5); palm = (v0[:, 1] - (.006 + .010 * np.clip((-.06 - v0[:, 2]) / .1, 0, 1))) / .03 + .5; gr = np.clip(np.maximum(tip_, palm), 0, 1)
    o = mesh(name, X, [np.array([f for f in F if len(f) == 4]), np.array([f for f in F if len(f) == 3]).reshape(-1, 3)] if any(len(f) == 3 for f in F) else np.array(F), glove_mat(), attrs=dict(grip=gr)); link(o)
    d = o.modifiers.new('d', 'DISPLACE'); d.strength = .0016; d.mid_level = 0; sd = o.modifiers.new('s', 'SUBSURF'); sd.levels = sd.render_levels = 2; t = bpy.data.textures.new(name, 'CLOUDS'); t.noise_scale = .018; d2 = o.modifiers.new('d2', 'DISPLACE'); d2.texture = t; d2.strength = .0011; d2.texture_coords = 'LOCAL'; return o
def thread(name, P, N_, m, step=2.5, L_=1.6, w=.28):
    """stitched seam: small thread capsules laid along polyline P (m)"""
    P = np.asarray(P); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.arange(.5 * step * mm, d[-1], step * mm); q = np.stack([np.interp(s, d, P[:, i]) for i in range(3)], 1); q2 = np.stack([np.interp(s + .3 * mm, d, P[:, i]) for i in range(3)], 1); T = q2 - q; T /= np.linalg.norm(T, axis=1)[:, None]; proto = bx(name + 'p', (0, 0, 0), (L_ / 2, w / 2, w / 2.2), m, 0, w * .42, seg=3); link(proto, hide=True); R = []
    for t, n in zip(T, np.interp(s[:, None], d, N_[:, 0])[:, :1] * 0 + 1): R.append(0)
    Nn = np.stack([np.interp(s, d, N_[:, i]) for i in range(3)], 1)
    for a, t, n in zip(q, T, Nn): y = np.cross(n, t); y /= np.linalg.norm(y); z = np.cross(t, y); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = t, y, z, a; c = proto.copy(); link(c); c.hide_render = False; c.matrix_world = Matrix(M.tolist())
def seams(o, lines, th, M=None, up=(0, 0, 1.)):
    """drop seam polylines onto the finished glove surface and stitch them; M: seam space -> object space"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    dg = bpy.context.evaluated_depsgraph_get(); bv = BVHTree.FromObject(o, dg); M = np.eye(3) if M is None else M
    for L_ in lines:
        L_ = np.array(L_, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(L_, axis=0).T))]; q = np.linspace(0, d[-1], 70); P, N_ = [], []
        for s in q:
            x, y = np.interp(s, d, L_[:, 0]), np.interp(s, d, L_[:, 1]); h = bv.ray_cast(Vector(M @ [x, y, .15]), Vector(M @ [0, 0, -1.]))
            if h[0] is not None: P.append(np.array(h[0]) + np.array(h[1]) * .0001); N_.append(np.array(h[1]))
        if len(P) > 4: thread('gs', P, np.array(N_), th, 2.1, 1.4, .26)
def pads(o, L_, mat, M=None):
    """moulded rubber armour ribs seated on the glove surface: (x, y, half length, half width, height, yaw) in seam space, mm except x,y"""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    bv = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); M = np.eye(3) if M is None else M
    for x, y, hl, hw, hh, yaw in L_:
        h = bv.ray_cast(Vector(M @ [x, y, .15]), Vector(M @ [0, 0, -1.]))
        if h[0] is None: continue
        n = np.array(h[1]); t = M @ np.array([math.cos(yaw), math.sin(yaw), 0.]); t = t - n * (t @ n); t /= np.linalg.norm(t); b = np.cross(n, t); q = np.eye(4); q[:3, 0], q[:3, 1], q[:3, 2], q[:3, 3] = t, b, n, np.array(h[0]) + n * hh * .25 * mm; c = bx('pad', (0, 0, 0), (hl, hw, hh), mat, 0, hh * .8, seg=4); c.matrix_world = Matrix(q.tolist()); e = c.modifiers.new('sub', 'SUBSURF'); e.levels = e.render_levels = 1
def rubber():
    m, g, b = new_mat('rubber'); P = g('ShaderNodeNewGeometry').outputs['Position']; g.set(b, 'Base Color', (.020, .021, .023, 1)); b.inputs['Roughness'].default_value = .48; g.set(b, 'Normal', bump(g, g.noise(P, 2600, 2), .12, .0002)); return m
def sleeve(cx, mat, hem, th):
    """heavy expedition-jacket cuff: folds compressed toward the wrist, turned hem, twin stitching"""
    n, k = 420, 300; s = np.linspace(0, 1, n); a = np.linspace(0, 2 * np.pi, k, endpoint=False); S_, A_ = np.meshgrid(s, a, indexing='ij'); x = -.0268 - .30 * s; ry, rz = .0365 + .012 * s, .0300 + .014 * s; cs = np.cos(A_), np.sin(A_); f = fbm(S_ * 16 + 1.1 * np.sin(A_ * 1. + 1.), np.cos(A_) * 1.2 + np.sin(A_) * .9, 1, 5, .5, seed=4); g_ = fbm(S_ * 7 + np.cos(A_ + .6), np.sin(A_) * 1.3 + 3, 1, 4, .5, seed=8, ridge=True); amp = sst(.03, .16, S_); D_ = amp * (.0052 * f + .0075 * (g_ - .45)) + .0009 * np.sin(A_ * 9 + 2) * (1 - amp) * .5; hemb = .0011 * (S_ < .052) * 1.
    lip = np.where(S_ < .006, -.0022 * (1 - S_ / .006), 0); R1, R2 = ry[:, None] + D_ + hemb + lip, rz[:, None] + D_ + hemb + lip; V = np.stack([np.repeat(x[:, None], k, 1), cx[0] + R1 * cs[0], cx[1] + R2 * cs[1] - .012 * S_], -1); inner = V[:1].copy(); inner[..., 0] -= .02; inner[0, :, 1:] = np.array(cx) + (inner[0, :, 1:] - cx) * .93; V2 = np.concatenate([inner, V]); m_ = n + 1; i = (np.arange(m_ - 1)[:, None] * k + np.arange(k)[None]).ravel(); j = (np.arange(m_ - 1)[:, None] * k + (np.arange(k)[None] + 1) % k).ravel(); u = np.stack([np.r_[[0], s][:, None] * .30 + 0 * np.zeros((m_, k)), np.repeat(a[None], m_, 0) * .040], -1).reshape(-1, 2); o = mesh('sleeve', V2.reshape(-1, 3), np.stack([i, i + k, j + k, j], 1), mat, uv=u); link(o)
    for r_ in (17, 20): P = np.r_[V[r_], V[r_][:1]]; Nn = np.c_[np.zeros(k + 1), np.r_[cs[0][0], cs[0][0][:1]], np.r_[cs[1][0], cs[1][0][:1]]]; thread('st', P + Nn * .0001, Nn, th, 2.7, 1.9, .34)
def sleeve_r(tip, th):
    """right jacket cuff, same cloth, running up the forearm (+Z in hand space)"""
    n, k = 260, 260; s = np.linspace(0, 1, n); a = np.linspace(0, 2 * np.pi, k, endpoint=False); S_, A_ = np.meshgrid(s, a, indexing='ij'); amp = sst(.03, .2, S_); D_ = amp * (.005 * fbm(S_ * 12, np.cos(A_) * 1.2 + np.sin(A_), 1, 5, seed=14) + .008 * (fbm(S_ * 5 + np.cos(A_), np.sin(A_) * 1.3, 1, 4, seed=18, ridge=True) - .45)) + .0011 * (S_ < .06); rx_, ry_ = .0365 + .016 * s, .0300 + .018 * s; z = .030 + .24 * s; V = np.stack([.0025 + (rx_[:, None] + D_) * np.cos(A_), -.007 + (ry_[:, None] + D_) * np.sin(A_), np.repeat(z[:, None], k, 1)], -1) - tip; inn = V[:1].copy(); c = inn.mean(1, keepdims=True); inn = c + (inn - c) * .93; inn[..., 2] += .02; V = np.concatenate([inn, V]); i = (np.arange(n)[:, None] * k + np.arange(k)[None]).ravel(); j = (np.arange(n)[:, None] * k + (np.arange(k)[None] + 1) % k).ravel(); u = np.stack([np.repeat(np.r_[[0], s][:, None], k, 1) * .24, np.repeat(a[None], n + 1, 0) * .04], -1).reshape(-1, 2); link(mesh('sleeveR', V.reshape(-1, 3), np.stack([i, j, j + k, i + k], 1), cloth(), uv=u))
    for r_ in (13, 16): P = np.r_[V[r_], V[r_][:1]]; Nn = np.c_[np.r_[np.cos(a), 1.], np.r_[np.sin(a), 0.], np.zeros(k + 1)]; thread('sr', P + Nn * .0001, Nn, th, 2.7, 1.9, .34)
def cloth():
    m, g, b = new_mat('cloth'); uv = g('ShaderNodeUVMap').outputs[0]; c, r, h = pbr(g, 'denim_fabric_04', .11, vec=uv, detile=False, sat=.30, val=.62, tint=(1.0, .93, .80)); P = g('ShaderNodeNewGeometry').outputs['Position']; wear = g.ramp(g.noise(P, 60, 6, .7), [(.45, 0), (.7, .35)]); g.set(b, 'Base Color', g.mix(wear, c, (.22, .20, .165))); g.set(b, 'Roughness', .88); g.set(b, 'Normal', bump(g, h, .9, .0005, bump(g, g.noise(P, 130, 5, .6), .25, .0012))); b.inputs['Sheen Weight'].default_value = .35; return m
def arm_left():
    v, out, F, own, D = hand_verts(dict(index=(18, 22, 12), middle=(22, 26, 14), ring=(26, 28, 14), pinky=(28, 28, 14), thumb=(8, 10))); sl = np.abs(v[:, 2] - .035) < .012; c = v[sl].mean(0); hy, hz = np.ptp(v[sl, 0]) / 2, np.ptp(v[sl, 1]) / 2; print('DBG wrist', c, hy, hz); X = np.stack([-(out[:, 2] - .035), -(out[:, 0] - c[0]), -(out[:, 1] - c[1])], 1); zc = -.0106 - (hz + .0020) - .0004; X[:, 2] += zc; w = sst(.01, .05, -X[:, 0] + .005); X[:, 1:] = np.array([0, zc]) + (X[:, 1:] - [0, zc]) * (1 + .03 * w)[:, None]
    F2 = [f[::-1] for f in F]; gl_ = glove('gloveL', X, F2, own, D, v); th, g, b = new_mat('thread'); g.set(b, 'Base Color', (.46, .37, .24, 1)); b.inputs['Roughness'].default_value = .7; seams(gl_, [[(.050, .006), (.080, .012), (.118, .0165)], [(.050, -.001), (.085, -.002), (.125, -.003)], [(.050, -.008), (.080, -.016), (.116, -.023)], [(.046, -.024), (.0445, -.006), (.0448, .010), (.046, .024)]], th); pads(gl_, [(.066 + .0085 * i, .001 + .0002 * i, 3.0, 13. - i * .6, 1.3, 0.) for i in range(5)], rubber()); sleeve((0., zc - .001), cloth(), None, th); return hy, hz, zc
def build_right():
    """right glove, index extended; origin = fingertip contact point, same orientation as WP.hand_R expects (fingers -Z, back -Y)"""
    v, out, F, own, D = hand_verts(dict(index=(4, 12, 10), middle=(58, 84, 50), ring=(66, 88, 50), pinky=(70, 86, 46), thumb=(22, 34))); i = np.where(own == 1)[0]; j = i[np.argsort(out[i, 2])[:10]]; tip = out[j].mean(0) + [0, .0062, .004]; X = out - tip; gr_ = glove('gloveR', X, F, own, D, v); th, g, b = new_mat('thread'); g.set(b, 'Base Color', (.46, .37, .24, 1)); b.inputs['Roughness'].default_value = .7; Mh = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]); z_ = lambda P: [(x - tip[0], z - tip[2]) for x, z in P]; seams(gr_, [z_([(.030, -.030), (.0375, -.085), (.044, -.120)]), z_([(.0070, -.030), (.0100, -.090), (.0130, -.104)]), z_([(-.014, -.030), (-.013, -.090), (-.0135, -.100)]), z_([(.029, .004), (.010, .006), (-.012, .006), (-.027, .004)]), z_([(.0310, -.100), (.0375, -.135), (.0440, -.166)]), z_([(.0450, -.097), (.0515, -.135), (.0560, -.163)]), z_([(.0410, -.1665), (.0500, -.1685), (.0590, -.1655)])], th, Mh); pads(gr_, [(.0385 + .0017 * i - tip[0], -.103 - .0072 * i - tip[2], 5.6 - .12 * i, 2.3, 1.15, .17) for i in range(3)] + [(.0450 + .0012 * i - tip[0], -.1365 - .0066 * i - tip[2], 5.0 - .1 * i, 2.1, 1.05, .17) for i in range(5)], rubber(), Mh); cuff = sleeve_r(tip, th); return tip
def env_world(hdr, strength, clamp=60.):
    """equirectangular light probe; rotation driven per plate so the rig can stay fixed"""
    w = bpy.data.worlds.new('probe'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes.clear(); g = N(w.node_tree); tc = g('ShaderNodeTexCoord').outputs['Generated']; rows = []
    for _ in range(3): n = g('ShaderNodeVectorMath', {0: tc}, operation='DOT_PRODUCT'); rows.append(n)
    v = g('ShaderNodeCombineXYZ', {i: rows[i].outputs['Value'] for i in range(3)}).outputs[0]; e = g('ShaderNodeTexEnvironment', {'Vector': v}); e.image = img(hdr); c = g('ShaderNodeVectorMath', {0: e.outputs[0], 1: (clamp,) * 3}, operation='MINIMUM').outputs[0]; b = g('ShaderNodeBackground', {'Color': c, 'Strength': strength}); g('ShaderNodeOutputWorld', {'Surface': b}); w.cycles.sampling_method = 'MANUAL'; w.cycles.sample_map_resolution = 1024
    return rows, b
def main():
    a = sys.argv[sys.argv.index('--') + 1:]; what, scene, ks = a[0], a[1], [int(k) for k in a[2].split(',')]; pct = float(a[3]) if len(a) > 3 else 1.; spp = int(a[4]) if len(a) > 4 else 40; t = time.time(); S = reset(spp, int(1920 * pct), int(1080 * pct), 6); S.render.film_transparent = True; S.cycles.texture_limit_render = 'OFF'; S.cycles.pass_alpha_threshold = .5; out = f'{SP}/renders/hands/{scene}'; os.makedirs(out, exist_ok=True)
    if what == 'L':
        hy, hz, zc = arm_left(); W_ = build_watch(); a1, a2 = (hy + .0046) / mm, (hz + .0040) / mm; z0 = zc / mm; th = np.linspace(.28, 2.5, 60); E_ = np.c_[a1 * np.sin(th), z0 + a2 * np.cos(th)]; s0 = np.array([[29.5, -6.0], [31.6, -7.6]]); E_ = E_[E_[:, 1] < -16]; E_[:, 0] = np.maximum(E_[:, 0], 33.2 * (E_[:, 1] > z0)); bracelet(np.r_[s0, E_], bpy.data.materials['ti'], bpy.data.materials['polished'])
    else: build_right()
    cfg = WP.LIGHT[scene]; rows, bg = env_world(cfg['hdr'].format(SP=SP, AS=AS), cfg['k']); key = bpy.data.lights.new('key', 'AREA'); key.size = .5; key.energy = 0; ko = bpy.data.objects.new('key', key); link(ko)
    gl = bpy.data.lights.new('holo', 'POINT'); gl.shadow_soft_size = .012; go = bpy.data.objects.new('holo', gl); link(go); sl = bpy.data.lights.new('sol', 'SUN'); so = bpy.data.objects.new('sol', sl); link(so); sc = cfg.get('sun', (0, 30, 0, (1, 1, 1), 1)); sl.energy = sc[2]; sl.color = sc[3]; sl.angle = math.radians(sc[4]); gl.energy = 0; gl.color = (.42, .84, 1.); co = camera(); passes(); print(f'BUILD {time.time()-t:.1f}s', flush=True)
    if len(a) > 5 and a[5] == 'close': WP.CLOSE = True
    for k in ks:
        for glow in ((False, True) if 'noglow' not in a else (False,)):
            pos, R, fov, Rw = WP.plate(what, scene, k); setcam(co, pos, R, fov); co.data.clip_start = .005
            for i in range(3): rows[i].inputs[1].default_value = Rw[i]                       # rig space -> world directions for the probe lookup
            d_ = np.array(WP.sun_dir(scene)) @ WP.rig_world(what, scene, k); so.rotation_euler = __import__('mathutils').Vector(d_.tolist()).to_track_quat('Z', 'Y').to_euler(); sl.energy = 0 if glow else sc[2]
            bg.inputs['Strength'].default_value = 0 if glow else cfg['k']; gl.energy = .0125 if glow else 0; go.location = (0, .002, .020) if what == 'L' else WP.holo_in_hand(scene, k); S.render.resolution_percentage = 50 if glow else 100; S.cycles.samples = max(8, spp // 2) if glow else spp; render_to(f'{out}/{what}{"g" if glow else "p"}{k:02d}.exr')
if __name__ == '__main__': main()
