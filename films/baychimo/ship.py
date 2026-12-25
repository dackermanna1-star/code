"""The SS Baychimo in 3D, measured from period photographs (Hudson's Bay Company Archives, 1931-33). 230 ft (70 m) long.
Ship space: x = metres from the stem (0) to the stern (70); y = port/starboard; z = metres above the waterline. The root object puts midships at the origin, bow towards +X."""
import os, bpy, math, random, numpy as np
from mathutils import Vector, Matrix
L = 70.0; HB = 5.4; KEEL = -4.4
SHEER = [(0, 7.3), (3, 6.95), (7.4, 6.35), (9.3, 4.75), (13.4, 4.7), (15.4, 5.85), (24, 5.35), (36, 5.0), (46, 4.95), (58, 5.2), (66, 5.65), (70, 6.0)]
DECK = [(0, 6.35), (3, 6.1), (7.6, 5.7), (7.7, 3.85), (15.2, 3.8), (15.3, 4.75), (24, 4.35), (36, 4.05), (46, 4.0), (58, 4.3), (66, 4.75), (70, 5.1)]
lin = lambda T, x: float(np.interp(x, [a for a, _ in T], [b for _, b in T]))
def sheer(x): return sum(lin(SHEER, x + d) for d in (-.35, 0, .35)) / 3
deck = lambda x: lin(DECK, x)
def line(x): return 1.9 * max(0, (30 - x) / 30) ** 1.8 + .9 * max(0, (x - 42) / 28) ** 2          # the plating's own gentle curve, which ignores the step down to the well deck
def ends(z): return (0.0 if z > .9 else .62 * (.9 - z) ** 1.45), (70.0 - .30 * max(0, 5.6 - z) if z > 3.2 else 69.28 - 2.05 * (3.2 - z) if z > .1 else 62.9)
def half(x, z):
    """Half breadth of the hull at a point along and up"""
    a, b = ends(z); u = (x - a) / (b - a)
    if u <= 0 or u >= 1: return 0.0
    v = min(1, max(0, (z + .3) / 5.5)); fb, pb = .30 - .12 * v, 1.75 + .55 * v; fs, ps = .36 - .20 * v, 1.7 + .5 * v
    q = 1 - (1 - min(1, u / fb)) ** pb; r = min(1, (1 - u) / fs); r = (1 - (1 - r) ** ps) * (1 - v) + math.sqrt(max(0, 1 - (1 - r) ** 2)) * v
    k = (z - KEEL) / 1.7; bil = 1 if k >= 1 else math.sqrt(max(0, 1 - (1 - k) ** 2)) * .72 + .28 * k
    return HB * q * r * bil

M = {}
def node_mat(name, col, rough=.6, metal=0.0, wear=None, wscale=1.0, amount=.5, bump=.1, streak=False, col2=None):
    """Paint with large soft patches, rust that runs downwards, and a fine bump. wear: colour showing through"""
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; K = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (wscale, wscale, wscale * (.11 if streak else 1)); K.new(tc.outputs['Object'], mp.inputs[0])
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 1.6; n1.inputs['Detail'].default_value = 9; n1.inputs['Roughness'].default_value = .68; K.new(mp.outputs[0], n1.inputs['Vector'])
    n0 = N.new('ShaderNodeTexNoise'); n0.inputs['Scale'].default_value = .35; n0.inputs['Detail'].default_value = 4; K.new(tc.outputs['Object'], n0.inputs['Vector'])
    mx0 = N.new('ShaderNodeMix'); mx0.data_type = 'RGBA'; K.new(n0.outputs[0], mx0.inputs['Factor']); mx0.inputs['A'].default_value = (*col, 1); mx0.inputs['B'].default_value = (*(col2 or [c * .62 for c in col]), 1); out = mx0.outputs['Result']
    if wear:
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = 1 - amount; r.color_ramp.elements[1].position = min(1, 1 - amount + .13); K.new(n1.outputs[0], r.inputs[0]); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; K.new(r.outputs[0], mx.inputs['Factor']); K.new(out, mx.inputs['A'])
        nr = N.new('ShaderNodeTexNoise'); nr.inputs['Scale'].default_value = 5; nr.inputs['Detail'].default_value = 6; K.new(tc.outputs['Object'], nr.inputs['Vector']); cr = N.new('ShaderNodeMix'); cr.data_type = 'RGBA'; K.new(nr.outputs[0], cr.inputs['Factor']); cr.inputs['A'].default_value = (*[c * .35 for c in wear], 1); cr.inputs['B'].default_value = (*wear, 1); K.new(cr.outputs['Result'], mx.inputs['B']); out = mx.outputs['Result']
    K.new(out, b.inputs['Base Color'])
    if bump: bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .05; K.new(n1.outputs[0], bp.inputs['Height']); K.new(bp.outputs[0], b.inputs['Normal'])
    M[name] = m; return m
def hull_mat(snow=0.0):
    """Riveted plating: long strakes, staggered butts, rivets, rust bleeding down, red lead below the waterline"""
    m = node_mat('hull', (.026, .027, .030), .62, 0, (.135, .052, .026), 1.9, .485, .25, True, (.058, .053, .050)); N = m.node_tree.nodes; K = m.node_tree.links; b = N['Principled BSDF']
    tc = [n for n in N if n.type == 'TEX_COORD'][0]; uv = N.new('ShaderNodeUVMap'); br = N.new('ShaderNodeTexBrick'); br.offset = .5; br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value = 6.2; br.inputs['Row Height'].default_value = 1.35; br.inputs['Mortar Size'].default_value = .022; br.inputs['Mortar Smooth'].default_value = .35; br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.80, .80, .80, 1); br.inputs['Mortar'].default_value = (.1, .1, .1, 1); K.new(uv.outputs[0], br.inputs['Vector'])
    old = b.inputs['Base Color'].links[0].from_socket; mu = N.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = .55; K.new(old, mu.inputs['A']); K.new(br.outputs['Color'], mu.inputs['B'])
    sp = N.new('ShaderNodeSeparateXYZ'); K.new(tc.outputs['Object'], sp.inputs[0]); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = .7; nz.inputs['Detail'].default_value = 5; K.new(tc.outputs['Object'], nz.inputs['Vector']); ad = N.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; K.new(nz.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = -1.3; K.new(sp.outputs['Z'], ad.inputs[2])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -.6; mr.inputs['From Max'].default_value = .35; mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = 0; K.new(ad.outputs[0], mr.inputs['Value']); lead = N.new('ShaderNodeMix'); lead.data_type = 'RGBA'; K.new(mr.outputs[0], lead.inputs['Factor']); K.new(mu.outputs['Result'], lead.inputs['A']); lead.inputs['B'].default_value = (.115, .030, .018, 1); K.new(lead.outputs['Result'], b.inputs['Base Color'])
    b2 = [n for n in N if n.type == 'BUMP'][0]; b3 = N.new('ShaderNodeBump'); b3.inputs['Strength'].default_value = .6; b3.inputs['Distance'].default_value = .04; K.new(br.outputs['Fac'], b3.inputs['Height']); b3.invert = True; K.new(b2.outputs[0], b3.inputs['Normal']); K.new(b3.outputs[0], b.inputs['Normal'])
    return m
def add_snow(m, th=.55, amount=1.0):
    """Snow lying on whatever faces up"""
    N = m.node_tree.nodes; K = m.node_tree.links; o = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]; old = o.inputs['Surface'].links[0].from_socket; g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); K.new(g.outputs['Normal'], s.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .9; n.inputs['Detail'].default_value = 7; tc = N.new('ShaderNodeTexCoord'); K.new(tc.outputs['Object'], n.inputs['Vector'])
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; K.new(n.outputs[0], a.inputs[0]); a.inputs[1].default_value = .9; K.new(s.outputs['Z'], a.inputs[2]); mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = th + .55; mr.inputs['From Max'].default_value = th + .75; mr.inputs['To Max'].default_value = amount; K.new(a.outputs[0], mr.inputs['Value'])
    p = N.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (.80, .84, .90, 1); p.inputs['Roughness'].default_value = .85; mx = N.new('ShaderNodeMixShader'); K.new(mr.outputs[0], mx.inputs[0]); K.new(old, mx.inputs[1]); K.new(p.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], o.inputs['Surface'])

ROOT = None
def obj(name, verts, faces, mat, smooth=False, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.parent = ROOT
    if mat: me.materials.append(M[mat])
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
def box(x0, x1, y0, y1, z0, z1, mat, bevel=.03, taper=0): return obj('box', [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0 + taper, y0 + taper, z1), (x1 - taper, y0 + taper, z1), (x1 - taper, y1 - taper, z1), (x0 + taper, y1 - taper, z1)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, bevel=bevel)
def tube(pts, r, mat, r2=None, n=12, cap=True):
    """A round bar through a list of points"""
    P = [Vector(p) for p in pts]; R = [r + ((r2 if r2 is not None else r) - r) * i / (len(P) - 1) for i in range(len(P))]; V = []; F = []; up = None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = (up if up and abs(up.dot(d)) < .95 else Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))); s = d.cross(a).normalized(); up = s.cross(d).normalized()
        V += [tuple(p + (s * math.cos(k * 2 * math.pi / n) + up * math.sin(k * 2 * math.pi / n)) * R[i]) for k in range(n)]
    for i in range(len(P) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    if cap: F += [tuple(range(n))[::-1], tuple((len(P) - 1) * n + k for k in range(n))]
    return obj('tube', V, F, mat, n > 7)
def wires(segs, r, mat='wire', n=5):
    """Many thin straight lines in one mesh"""
    V, F = [], []
    for a, b in segs:
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); u = s.cross(d); o = len(V)
        for p in (a, b): V += [tuple(p + (s * math.cos(k * 2 * math.pi / n) + u * math.sin(k * 2 * math.pi / n)) * r) for k in range(n)]
        F += [(o + k, o + (k + 1) % n, o + n + (k + 1) % n, o + n + k) for k in range(n)]
    return obj('wires', V, F, mat)
def rail(pts, h=1.05, bars=3, r=.022, mat='white', step=1.5):
    S = []; P = [Vector(p) for p in pts]
    for a, b in zip(P, P[1:]):
        for j in range(1, bars + 1): S.append((a + Vector((0, 0, h * j / bars)), b + Vector((0, 0, h * j / bars))))
        n = max(1, round((b - a).length / step)); S += [(a.lerp(b, i / n), a.lerp(b, i / n) + Vector((0, 0, h))) for i in range(n + 1)]
    return wires(S, r, mat, 6)
def cowl(x, y, z, h, r, mat='buff', face=1):
    """A ventilator: pipe, bend and wide mouth"""
    tube([(x, y, z), (x, y, z + h)], r, mat, n=20); a = [(x - face * (.9 * r) * (1 - math.cos(t)), y, z + h + 1.1 * r * math.sin(t)) for t in np.linspace(0, math.pi / 2, 7)]; V = []; F = []; n = 24
    for i, p in enumerate(a):
        t = i / 6 * math.pi / 2; R = r * (1 + .9 * (i / 6) ** 1.6); d = Vector((-face * math.sin(t), 0, math.cos(t))); s = Vector((0, 1, 0)); u = d.cross(s); V += [tuple(Vector(p) + (s * math.cos(k * 2 * math.pi / n) + u * math.sin(k * 2 * math.pi / n)) * R) for k in range(n)]
    for i in range(6): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
    o = obj('cowl', V, F, mat, True); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .03; o2 = tube([a[-2], a[-1]], r * 1.5, 'dark', n=20); return o
def disc(p, nrm, r, mat, t=.03, n=20): nrm = Vector(nrm).normalized(); return tube([Vector(p), Vector(p) + nrm * t], r, mat, n=n)
def porthole(x, z, side, r=.17):
    y = half(x, z) * side; d = Vector(((half(x - .2, z) - half(x + .2, z)) / .4, side, 0)).normalized(); d = Vector((half(x - .2, z) - half(x + .2, z), .4 * side, 0)).normalized(); disc(Vector((x, y, z)) - d * .02, d, r * 1.35, 'hull', .06); disc(Vector((x, y, z)), d, r, 'glass', .05)
def text(s, size, mat, M4, ext=.012, font=None):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.extrude = ext; c.align_x = 'CENTER'; c.space_character = 1.22
    if font: c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.parent = ROOT; o.matrix_local = M4; c.materials.append(M[mat]); return o

def letter(ch, size, x, z, side, y=None):
    """One painted letter lying on the plating"""
    if y is not None and abs(y) < .35: n = Vector((1, 0, -.30)).normalized()
    else: n = Vector((half(x - .12, z) - half(x + .12, z), .24 * side, -.24 * (half(x, z + .15) - half(x, z - .15)) / .3)).normalized()
    up = Vector((0, 0, 1)); up = (up - n * up.dot(n)).normalized(); tx = up.cross(n); m = Matrix.Identity(4); m.col[0][:3], m.col[1][:3], m.col[2][:3] = tx, up, n; m.translation = Vector((x, half(x, z) * side if y is None else y, z)) + n * .075; return text(ch, size, 'letter', m, .008, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/fonts/Inter-Regular.otf'))
def wrap(o, side):
    """Bend a flat letter to follow the curve of the plating, as paint would"""
    dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); mw = o.matrix_world.copy(); n = bpy.data.objects.new('letter', me); bpy.context.scene.collection.objects.link(n); n.parent = o.parent
    for v in me.vertices: q = mw @ v.co; v.co = (q.x, side * (half(q.x, q.z) + .045), q.z)
    if not me.materials: me.materials.append(M['letter'])
    bpy.data.objects.remove(o); return n
def hull():
    nu, nv = 200, 40; V = []; UV = []; F = []
    us = [0.5 - .5 * math.cos(math.pi * i / nu) * (1) for i in range(nu + 1)]; us = [.55 * a + .45 * i / nu for i, a in enumerate(us)]
    for side in (1, -1):
        o = len(V)
        for i, u in enumerate(us):
            for j in range(nv + 1):
                v = j / nv; x = u * L
                for _ in range(5): z = KEEL + v * (sheer(x) - KEEL); a, b = ends(z); x = a + u * (b - a)
                y = half(x, z) if 0 < i < nu else 0; V.append((x, side * y, z)); UV.append((x, z - .85 * line(x)))
        for i in range(nu):
            for j in range(nv): q = (o + i * (nv + 1) + j, o + (i + 1) * (nv + 1) + j, o + (i + 1) * (nv + 1) + j + 1, o + i * (nv + 1) + j + 1); F.append(q if side < 0 else q[::-1])
    o = obj('hull', V, F, 'hull', True); l = o.data.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [c for p in o.data.loops for c in UV[p.vertex_index]]); m = o.modifiers.new('w', 'WELD'); m.merge_threshold = .002; m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .07; m.offset = -1
    # deck, and the caprail along the bulwarks
    V, F = [], []; xs = [.25 + i * (69.4 / 240) for i in range(241)]
    for x in xs: z = deck(x); y = max(.01, half(x, z) - .05); V += [(x, -y, z), (x, -y / 2, z + .05), (x, 0, z + .07), (x, y / 2, z + .05), (x, y, z)]
    F = [(i * 5 + k, i * 5 + k + 1, (i + 1) * 5 + k + 1, (i + 1) * 5 + k) for i in range(240) for k in range(4)]; obj('deck', V, F, 'deck')
    for side in (1, -1): P = [(x, side * max(.02, half(x, sheer(x)) - .02), sheer(x) + .02) for x in np.linspace(.12, 69.6, 150)]; tube(P, .075, 'hull', n=8)
    for side in (1, -1):
        for z0, x0, x1 in ((3.35, 1.2, 66),): tube([(x, side * (half(x, z0) + .02), z0 + .85 * line(x)) for x in np.linspace(x0, x1, 90) if half(x, z0)], .055, 'hull', n=6)
        [wires([((x, side * (half(x, deck(x)) - .08), deck(x)), (x, side * (half(x, sheer(x)) - .08), sheer(x)))], .05, 'hull') for x in np.arange(16, 45, 1.5)]
        for x in (5, 6.5): porthole(x, 4.55, side)
        for x in (56, 58.2, 60.4, 62.4): porthole(x, 3.75, side)
        # hawse pipe and anchor
        x, z = 2.1, 5.15; y = half(x, z) * side; d = Vector((.55, side, -.12)).normalized(); disc(Vector((x, y, z)) - d * .05, d, .47, 'hull', .13); disc(Vector((x, y, z)), d, .33, 'dark', .10); tube([Vector((x, y, z)) + d * .10, Vector((x, y, z - .8)) + d * .18], .10, 'iron'); tube([Vector((x - .55, y * .9, z - .62)) + d * .25, Vector((x, y, z - .92)) + d * .2, Vector((x + .55, y * 1.05, z - .62)) + d * .22], .12, 'iron', .05)
        # name on the bow, following the plating
        for k, ch in enumerate('BAYCHIMO'): x = 3.6 + .52 * (7 - k if side > 0 else k); wrap(letter(ch, .70, x, 5.35 - .06 * (x - 3.6), side), side)
        for k in range(14): z = -1.2 + .36 * k; x = 1.5 + max(0, .62 * max(0, .9 - z) ** 1.45); wires([((x, side * (half(x, z) + .02), z), (x + .16, side * (half(x + .16, z) + .02), z))], .035, 'letter')
    for t, z, sz, sp in (('BAYCHIMO', 4.55, .74, .74), ('LONDON', 3.55, .64, .66)):
        for k, ch in enumerate(t): y = ((len(t) - 1) / 2 - k) * -sp; xs = np.linspace(60, ends(z)[1] - .001, 900); ys = [half(q, z) for q in xs]; x = float(np.interp(-abs(y) - .001, [-q for q in ys], xs)); letter(ch, sz, x, z, 1 if y >= 0 else -1, y)
    box(62.6, 65.0, -.12, .12, -4.3, 1.2, 'hull')
def winch(x, z, w=2.2): tube([(x, -w / 2, z + .55), (x, w / 2, z + .55)], .11, 'iron'); [tube([(x, y - .28, z + .55), (x, y + .28, z + .55)], .34, 'iron', n=16) for y in (-w / 2 + .3, w / 2 - .3)]; box(x - .5, x + .5, -.6, .6, z, z + .55, 'iron'); [disc((x, y, z + .55), (0, 1, 0), .5, 'iron', .06) for y in (-.7, .7)]
def hatch(x0, x1, z, w=4.6): box(x0, x1, -w / 2, w / 2, z, z + .75, 'iron'); box(x0 - .06, x1 + .06, -w / 2 - .06, w / 2 + .06, z + .70, z + .86, 'canvas', .05); [box(x, x + .08, -w / 2 - .1, w / 2 + .1, z + .84, z + .90, 'iron', 0) for x in np.arange(x0 + .6, x1, 1.1)]
def shrouds(x, top, zf, side, n=4, spread=3.2, y=None):
    f = [Vector((x + .5 + spread * k / (n - 1), side * (half(x + .5 + spread * k / (n - 1), zf) - .1), zf)) for k in range(n)]; t = Vector((x, side * .22, top)); S = [(p, t) for p in f]; wires(S, .022); r = []
    for j in range(1, int((top - zf) / .42)): u = j * .42 / (top - zf); r.append((f[0].lerp(t, u), f[-1].lerp(t, u)))
    wires(r, .012)
def rig():
    # foremast with the box-shaped crow's nest
    x = 18.6; d = deck(x); H = d + 14.8; tube([(x, 0, d), (x, 0, d + 10.6)], .27, 'buff', .20, 20); tube([(x, 0, d + 10.0), (x, 0, H)], .11, 'buff', .05); [box(x - .7, x + .7, -.8, .8, d + 10.45, d + 10.6, 'buff')]; tube([(x, -.9, d + 10.3), (x, .9, d + 10.3)], .07, 'buff')
    c = d + 11.5; box(x - .72, x + .72, -.78, .78, c, c + 1.45, 'canvas', .04); box(x - .80, x + .80, -.86, .86, c - .08, c, 'buff'); box(x - .78, x + .78, -.84, .84, c + 1.42, c + 1.52, 'buff'); wires([((x - .72 + i * .24, s * .80, c), (x - .72 + i * .24, s * .80, c + 1.45)) for i in range(7) for s in (1, -1)] + [((x + s * .74, -.78 + i * .26, c), (x + s * .74, -.78 + i * .26, c + 1.45)) for i in range(7) for s in (1, -1)], .018, 'buff'); tube([(x, -1.7, H - .9), (x, 1.7, H - .9)], .045, 'buff')
    box(x - .55, x + .55, -.45, .45, d + 5.5, d + 5.56, 'iron', 0); rail([(x - .55, -.45, d + 5.56), (x - .55, .45, d + 5.56)], .8, 2, .015, 'iron'); wires([((x + .30, y, d), (x + .30, y, d + 10.5)) for y in (-.18, .18)] + [((x + .30, -.18, d + .35 * j), (x + .30, .18, d + .35 * j)) for j in range(1, 30)], .014)
    [shrouds(x, d + 10.4, sheer(x + 1), s) for s in (1, -1)]; wires([((x, 0, d + 10.4), (.4, 0, 7.4)), ((x, 0, H - .3), (.4, 0, 7.5)), ((x, 0, d + 10.4), (31.2, 0, deck(31) + 1)), ((x, 0, H), (36.8, 0, deck(37) + 15))], .02)
    for s in (1, -1): tube([(x + .3, s * .5, d + 1.0), (30.0, s * 1.6, d + .9)], .15, 'buff', .10); tube([(x - .3, s * .5, d + 1.0), (8.0, s * 1.4, 7.0)], .15, 'buff', .10); wires([((x, s * .4, d + 10.2), (29.5, s * 1.6, d + 1.0)), ((x, s * .4, d + 10.2), (8.5, s * 1.4, 7.0))], .014)
    # mainmast behind the bridge, with a boom topped up beside it
    x = 37.0; d = deck(x); H = d + 15.8; tube([(x, 0, d), (x, 0, d + 10.7)], .28, 'buff', .20, 20); tube([(x, 0, d + 10.2), (x, 0, H)], .12, 'buff', .05); box(x - .5, x + .5, -.6, .6, d + 10.5, d + 10.62, 'buff'); tube([(x, -1.1, H - 1.3), (x, 1.1, H - 1.3)], .045, 'buff'); [shrouds(x, d + 10.5, sheer(x + 1), s) for s in (1, -1)]; tube([(x + .5, .5, d + 1), (x + 1.7, .8, d + 10.2)], .15, 'buff', .10); tube([(x + .5, -.5, d + 1), (45.2, -1.5, d + 1.0)], .15, 'buff', .10); wires([((x, 0, H), (68.8, 0, 9.3)), ((x, 0, d + 10.5), (45, 0, deck(45) + .4)), ((x + .1, .2, d + 10.4), (x + 1.7, .8, d + 10.2))], .018)
def fore():
    winch(3.6, deck(3.6), 2.6); rail([(7.5, y, deck(7.4)) for y in (-half(7.5, 5.6) + .1, half(7.5, 5.6) - .1)], 1.0, 2); [tube([(x, s * (half(x, deck(x)) - .55), deck(x)), (x, s * (half(x, deck(x)) - .55), deck(x) + .5)], .13, 'iron') for x in (2.4, 5.8, 13.2, 28, 42) for s in (1, -1)]
    [cowl(6.6, s * 1.7, deck(6.6), 1.3, .24) for s in (1, -1)]; hatch(9.0, 13.2, deck(10), 4.0); winch(16.4, deck(16.4)); winch(20.8, deck(20.8)); hatch(22.6, 28.6, deck(25)); [cowl(17.7, s * 1.3, deck(17.7), 3.0, .30) for s in (1, -1)]; tube([(0.6, 0, 6.3), (.6, 0, 9.6)], .05, 'buff'); box(4.6, 5.4, -.8, .8, deck(5), deck(5) + .5, 'iron')
    for s in (1, -1): [box(7.6, 7.66, s * y - .38, s * y + .38, deck(8) + .05, deck(8) + 1.75, 'wood', .01) for y in (1.0, 2.3)]
def bridge():
    d = deck(33); x0, x1 = 30.6, 35.9; box(x0, x1, -3.5, 3.5, d, d + 2.55, 'white', .05); box(x0 - .35, x1 + .9, -3.9, 3.9, d + 2.55, d + 2.66, 'white', .02)
    for s in (1, -1):
        for x in (31.6, 33.0): disc((x, s * 3.5, d + 1.6), (0, s, 0), .20, 'iron', .04); disc((x, s * 3.5, d + 1.6), (0, s, 0), .15, 'glass', .05)
        box(34.3, 35.0, s * 3.5 - .03, s * 3.5 + .03, d + .15, d + 2.0, 'wood', .01)
    [(disc((x0, y, d + 1.6), (-1, 0, 0), .20, 'iron', .04), disc((x0, y, d + 1.6), (-1, 0, 0), .15, 'glass', .05)) for y in (-2.4, -.8, .8, 2.4)]
    z = d + 2.66; w0, w1, wy = 30.9, 33.6, 1.55; box(w0, w1, -wy, wy, z, z + .95, 'wood', .02); box(w0 - .2, w1 + .2, -wy - .22, wy + .22, z + 2.12, z + 2.26, 'roof', .03); wires([((w0 + .02, y, z + .9), (w0 + .02, y, z + 2.15)) for y in np.linspace(-wy, wy, 6)] + [((x, s * wy, z + .9), (x, s * wy, z + 2.15)) for x in np.linspace(w0, w1, 5) for s in (1, -1)] + [((w1, y, z + .9), (w1, y, z + 2.15)) for y in np.linspace(-wy, wy, 4)], .07, 'wood', 4); box(w0 + .05, w1 - .05, -wy + .04, wy - .04, z + .93, z + 2.13, 'glass', 0)
    wires([((x, s * (wy + .02), z), (x, s * (wy + .02), z + .95)) for x in np.arange(w0, w1, .16) for s in (1, -1)] + [((w0 - .02, y, z), (w0 - .02, y, z + .95)) for y in np.arange(-wy, wy, .16)], .012, 'dark', 4)
    box(w1 + .1, 35.8, -1.7, 1.7, z, z + 1.55, 'wood', .02); box(w1, 35.95, -1.85, 1.85, z + 1.55, z + 1.65, 'roof', .02); tube([(34.6, 0, z + 1.6), (34.6, 0, z + 2.7)], .11, 'iron'); disc((34.6, 0, z + 2.7), (0, 0, 1), .2, 'brass', .12); tube([(w0 + .4, .9, z + 2.2), (w0 + .4, .9, z + 3.9)], .03, 'buff')
    rail([(w1 + 3.1, -3.8, z), (x0 - .3, -3.8, z), (x0 - .3, 3.8, z), (w1 + 3.1, 3.8, z), (w1 + 3.1, -3.8, z)]); wires([((x0 - .3, y, z), (x0 - .3, y, z + 1.0)) for y in np.arange(-3.8, 3.8, .35)], .03, 'white')
    for s in (1, -1): [wires([((35.9 + .16 * j, s * 2.4, z - .22 * j), (35.9 + .16 * j, s * 3.2, z - .22 * j))], .04, 'iron') for j in range(12)]; box(32.0, 32.4, s * 4.0 - .1, s * 4.0 + .1, z + .5, z + .95, 'brass')
    hatch(39.2, 43.8, deck(41)); winch(38.4, deck(38.4)); box(38.9, 40.0, 2.9, 4.4, deck(39), deck(39) + 1.7, 'iron')
def boat(x0, y, z, ln=7.6, wd=2.1):
    """A clinker lifeboat under canvas, on its chocks, with davits"""
    V, F = [], []; n, m = 28, 14
    for i in range(n + 1):
        u = i / n; b = wd / 2 * (1 - abs(2 * u - 1) ** 2.6); k = .75 * abs(2 * u - 1) ** 2.4
        for j in range(m + 1): a = math.pi * j / m; V.append((x0 + ln * u, y + b * math.cos(a) * (1 if True else 0), z + 1.05 + .28 * k - (1.0 - .5 * k) * math.sin(a) ** .75))
    F = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]; o = obj('boat', V, F, 'white', True); V, F = [], []
    for i in range(n + 1):
        u = i / n; b = wd / 2 * (1 - abs(2 * u - 1) ** 2.6) + .03; k = .28 * .75 * abs(2 * u - 1) ** 2.4
        for j in range(9): q = -1 + j / 4; V.append((x0 + ln * u, y + b * q, z + 1.08 + k + .42 * (1 - abs(q)) * (1 - abs(2 * u - 1) ** 6) + .02 * math.sin(i * 1.7 + j)))
    F = [(i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j) for i in range(n) for j in range(8)]; obj('cover', V, F, 'canvas', True); s = 1 if y > 0 else -1
    for x in (x0 + 1.2, x0 + ln - 1.2): box(x - .1, x + .1, y - .7, y + .7, z - .3, z + .25, 'wood'); tube([(x, y + s * 1.25, z - .4), (x, y + s * 1.25, z + 1.9)] + [(x, y + s * (1.25 - .75 * (1 - math.cos(a))), z + 1.9 + .75 * math.sin(a)) for a in np.linspace(.2, 1.9, 8)], .075, 'white'); wires([((x, y + s * .35, z + 2.6), (x, y, z + 1.3))], .02)
def aft():
    d = deck(47); x0, x1 = 45.9, 65.6; zt = d + 2.2; yb = lambda x: min(3.9, half(x, 4.3) - .75)
    P = [(x, yb(x)) for x in np.linspace(x0, x1, 40)]; Q = P + [(x, -y) for x, y in P[::-1]]; n = len(Q); dz = lambda x: deck(x) - .1
    obj('house', [(x, y, dz(x)) for x, y in Q] + [(x, y, zt + .35 * max(0, (x - 56) / 10)) for x, y in Q], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n, 2 * n))], 'white', bevel=.03)
    top = lambda x: zt + .35 * max(0, (x - 56) / 10); P2 = [(x, min(4.5, half(min(x, 68.5), 5.4) - .1)) for x in np.linspace(x0 - .4, 66.4, 40)]; Q = P2 + [(x, -y) for x, y in P2[::-1]]; n = len(Q); obj('boatdeck', [(x, y, top(x)) for x, y in Q] + [(x, y, top(x) + .11) for x, y in Q], [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)] + [tuple(range(n, 2 * n)), tuple(range(n))[::-1]], 'white')
    for s in (1, -1):
        for x in (47.2, 48.7, 51.6, 54, 57.2, 59.4, 61.6): disc((x, s * yb(x), d + 1.35), (0, s, 0), .20, 'iron', .05); disc((x, s * yb(x), d + 1.35), (0, s, 0), .15, 'glass', .06)
        [box(x, x + .75, s * yb(x) - .04, s * yb(x) + .04, d + .1, d + 1.95, 'wood', .01) for x in (50.0, 55.4)]; rail([(x, s * y, top(x) + .11) for x, y in P2[::3] + [P2[-1]]]); [tube([(x, s * (min(4.5, half(min(x, 68.5), 5.4) - .1) - .08), deck(x)), (x, s * (min(4.5, half(min(x, 68.5), 5.4) - .1) - .08), top(x))], .05, 'white', n=8) for x in np.arange(46, 66, 2.8)]
    rail([(66.4, y, top(66.4) + .11) for y in (-P2[-1][1], P2[-1][1])]); rail([(x0 - .4, y, zt + .11) for y in (-4.4, 4.4)])
    t = zt + .11; box(46.7, 50.1, -1.7, 1.7, t, t + 1.75, 'wood', .03); box(46.5, 50.3, -1.9, 1.9, t + 1.75, t + 1.86, 'roof', .02); [box(x, x + .5, s * 1.7 - .03, s * 1.7 + .03, t + .75, t + 1.35, 'glass', 0) for x in (47.1, 48.1, 49.1) for s in (1, -1)]
    a, b, h = 47.6, 49.2, t + 1.86; S = []; c = [(a, -.8), (b, -.8), (b, .8), (a, .8)]
    for k in range(4): p, q = c[k], c[(k + 1) % 4]; S += [((*p, h), (*p, h + 2.3)), ((*p, h + 2.3), (*q, h + 2.3)), ((*p, h + 1.15), (*q, h + 1.15)), ((*p, h), (*q, h + 1.15)), ((*q, h + 1.15), (*p, h + 2.3))]
    wires(S, .045, 'white', 4); box(a - .1, b + .1, -.9, .9, h + 2.3, h + 2.36, 'white', 0)
    # funnel, its casing, pipes and guys
    f = 53.6; box(51.2, 56.0, -1.9, 1.9, t, t + 1.0, 'white', .04); T_ = t + 9.3; tube([(f, 0, t + .9), (f - .05, 0, T_ - 1.55)], .82, 'buff', n=40, cap=False); tube([(f - .05, 0, T_ - 1.56), (f - .08, 0, T_)], .825, 'soot', n=40, cap=False); disc((f - .08, 0, T_ - .5), (0, 0, 1), .80, 'dark'); [tube([(f, 0, z), (f, 0, z + .09)], .87, 'buff', n=40) for z in (t + 1.0, t + 5.7, T_ - 1.62)]; tube([(f, 0, T_ - .06), (f, 0, T_ + .03)], .87, 'soot', n=40, cap=False)
    tube([(f - 1.1, .25, t + .9), (f - 1.1, .25, T_ - 1.0)], .10, 'buff'); tube([(f + 1.05, -.2, t + .9), (f + 1.05, -.2, T_ - 1.1)], .07, 'buff'); wires([((f, 0, T_ - 1.6), (f + dx, s * 3.8, t + .1)) for dx in (-4.5, 4.2) for s in (1, -1)], .018); [cowl(51.9, s * 1.2, t + .9, 1.5, .33) for s in (1, -1)]; [cowl(55.2, s * 1.15, t + .9, 2.3, .40, face=1) for s in (1, -1)]; tube([(56.0, .0, t), (55.95, .0, t + 5.3)], .13, 'buff'); tube([(55.95, 0, t + 5.0), (55.95, 0, t + 5.6)], .2, 'dark')
    cowl(44.7, 1.5, deck(44.7), 3.0, .30); cowl(44.7, -1.5, deck(44.7), 3.0, .30); [cowl(x, y, top(x) + .1, 1.4, .24) for x, y in ((58.4, .9), (59.2, -.9), (64.6, 0))]; box(60.2, 62.4, -.9, .9, top(61) + .1, top(61) + .9, 'wood', .03, .15); [boat(56.9, s * 3.1, top(58) + .45) for s in (1, -1)]
    P = [(x, half(min(x, 69.7), sheer(x)) - .08) for x in np.linspace(65.8, 69.85, 14)]; rail([(x, y, sheer(x) - .05) for x, y in P] + [(x, -y, sheer(x) - .05) for x, y in P[::-1]], 1.1, 3, .024); tube([(69.0, 0, deck(69)), (69.35, 0, deck(69) + 4.4)], .05, 'dark'); winch(67.4, deck(67.4), 1.6); box(66.6, 68.2, 1.4, 2.2, deck(67), deck(67) + .8, 'wood')
def build(snow=0.0, lit=False):
    global ROOT
    ROOT = bpy.data.objects.new('ship', None); bpy.context.collection.objects.link(ROOT); hull_mat(); node_mat('deck', (.16, .125, .09), .8, 0, (.05, .04, .035), 1.3, .5, .3); node_mat('white', (.62, .60, .55), .55, 0, (.30, .115, .045), 1.4, .39, .12, True, (.50, .48, .43)); node_mat('buff', (.46, .335, .19), .55, 0, (.25, .09, .035), 1.2, .40, .1, True, (.38, .27, .15)); node_mat('soot', (.022, .021, .021), .7, 0, (.22, .08, .03), 1.3, .36, .1, True); node_mat('wood', (.095, .042, .022), .5, 0, (.16, .12, .09), 2, .40, .2, True, (.06, .028, .016)); node_mat('roof', (.17, .165, .16), .85); node_mat('canvas', (.44, .42, .37), .9, 0, (.24, .20, .15), 1.5, .42, .5); node_mat('iron', (.055, .052, .05), .55, .3, (.25, .085, .03), 2.5, .50, .2); node_mat('wire', (.045, .042, .04), .6, .4); node_mat('dark', (.006, .006, .007), .9); node_mat('brass', (.40, .26, .09), .35, .9); node_mat('letter', (.66, .65, .60), .6, 0, (.16, .06, .03), 5, .34)
    g = bpy.data.materials.new('glass'); g.use_nodes = True; b = g.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.012, .016, .02, 1); b.inputs['Roughness'].default_value = .12; M['glass'] = g
    hull(); fore(); bridge(); aft(); rig()
    if snow: [add_snow(M[k], 1 - snow) for k in ('deck', 'white', 'canvas', 'roof', 'iron', 'wood', 'hull', 'buff')]
    ROOT.matrix_world = Matrix.Translation((L / 2, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)) if False else Matrix.Translation((L / 2, 0, 0)) @ Matrix.Rotation(math.pi, 4, 'Z'); return ROOT
