"""Blender (bpy) helpers: a small set-building kit plus a light-group renderer.

Every still is rendered with one pass per light group and a depth pass, so lamps can be
switched, dimmed and flickered afterwards and the camera can move, at almost no cost per frame.
"""
import bpy, bmesh, math, os, glob, time, random, numpy as np
from mathutils import Vector, Euler, Matrix
PH, TEX = '/opt/assets/ph', '/opt/assets/tex'

def reset(bg=(0, 0, 0)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    n = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    n.inputs[0].default_value = (*bg, 1); n.inputs[1].default_value = 1
    return s

def link(o): bpy.context.scene.collection.objects.link(o); return o

def mat(name='m', color=(.5, .5, .5), rough=.6, metal=0, spec=.5, emit=None, estr=0, trans=0, ior=1.45, coat=0, alpha=1, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    def S(k, v):
        if k in b.inputs: b.inputs[k].default_value = v
    S('Base Color', (*color, 1)); S('Roughness', rough); S('Metallic', metal); S('Specular IOR Level', spec)
    S('Transmission Weight', trans); S('IOR', ior); S('Coat Weight', coat); S('Alpha', alpha); S('Sheen Weight', sheen)
    if emit: S('Emission Color', (*emit, 1)); S('Emission Strength', estr)
    return m

def texmat(tex, scale=1.0, tint=None, sat=1.0, val=1.0, rough_mul=1.0, bump=1.0, rot=0, coat=0, mix=0.0):
    """Poly Haven PBR texture, box mapped in object space (metres)."""
    m = bpy.data.materials.new(tex); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3
    mp.inputs['Rotation'].default_value = (0, 0, rot); L.new(tc.outputs['Object'], mp.inputs[0])
    def img(f, cs):
        n = N.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{TEX}/{tex}/{f}.jpg', check_existing=True)
        n.image.colorspace_settings.name = cs; n.projection = 'BOX'; n.projection_blend = .1; L.new(mp.outputs[0], n.inputs[0]); return n
    d = img('Diffuse', 'sRGB'); out = d.outputs[0]
    h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val
    L.new(out, h.inputs['Color']); out = h.outputs[0]
    if tint:
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY' if mix == 0 else 'MIX'
        x.inputs[0].default_value = 1 if mix == 0 else mix; L.new(out, x.inputs[6]); x.inputs[7].default_value = (*tint, 1); out = x.outputs[2]
    L.new(out, b.inputs['Base Color'])
    if os.path.exists(f'{TEX}/{tex}/Rough.jpg'):
        r = img('Rough', 'Non-Color'); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = rough_mul
        L.new(r.outputs[0], q.inputs[0]); L.new(q.outputs[0], b.inputs['Roughness'])
    if os.path.exists(f'{TEX}/{tex}/Displacement.jpg') and bump:
        r = img('Displacement', 'Non-Color'); q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = .5 * bump
        q.inputs['Distance'].default_value = .01; L.new(r.outputs[0], q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .25
    return m

def box(c, s, m=None, bevel=0.0, rot=(0, 0, 0), name='box'):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES', profile=.7)
    bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me)); o.location = c; o.rotation_euler = rot
    if m: me.materials.append(m)
    return o

def bb(x0, x1, y0, y1, z0, z1, m=None, bevel=0.0, name='box'):
    return box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)), m, bevel, name=name)

def cyl(c, r, h, m=None, r2=None, seg=64, rot=(0, 0, 0), smooth=True, bevel=0):
    me = bpy.data.meshes.new('cyl'); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle() > 1], offset=bevel, segments=3, affect='EDGES')
    for f in bm.faces: f.smooth = smooth and len(f.verts) == 4
    bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new('cyl', me)); o.location = c; o.rotation_euler = rot
    if m: me.materials.append(m)
    return o

def lathe(profile, m=None, c=(0, 0, 0), seg=96, rot=(0, 0, 0)):
    """profile: list of (r,z). Revolved, smooth."""
    vs, fs = [], []; n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, z in profile: vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % seg) * n + j; fs.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('lathe'); me.from_pydata(vs, [], fs); me.validate(); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new('lathe', me)); o.location = c; o.rotation_euler = rot
    if m: me.materials.append(m)
    return o

def holed_disc(z, R, t, rings, m, bevel=.0002, c=(0, 0)):
    """Flat disc with circular holes, made from one filled 2D curve. rings: [(count, radius, hole_radius, phase)]"""
    cu = bpy.data.curves.new('disc', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = t / 2 - bevel; cu.bevel_depth = bevel; cu.bevel_resolution = 3
    def circ(x, y, r, n):
        sp = cu.splines.new('POLY'); sp.points.add(n - 1); sp.use_cyclic_u = True
        for i in range(n): a = 2 * math.pi * i / n; sp.points[i].co = (x + r * math.cos(a), y + r * math.sin(a), 0, 1)
    circ(0, 0, R, 256)
    for n, rad, hr, ph0 in rings:
        for i in range(n): a = 2 * math.pi * i / n + ph0; circ(rad * math.cos(a), rad * math.sin(a), hr, 40)
    cu.materials.append(m); o = link(bpy.data.objects.new('disc', cu)); o.location = (*c, z); return o

_cache = {}
def ph(name, loc=(0, 0, 0), rz=0, scale=1.0, rot=None, only=None, dark=None):
    """Import a Poly Haven model, dropped so that its lowest point sits on loc.z."""
    f = glob.glob(f'{PH}/{name}/*.gltf')[0]; before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in before]
    if only:
        for o in list(new):
            if o.type == 'MESH' and not any(k in o.name for k in only): new.remove(o); bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    ms = [o for o in new if o.type == 'MESH']; P = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]
    lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)])
    e = link(bpy.data.objects.new(name, None)); piv = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    for o in new:
        if o.parent is None: mw = o.matrix_world.copy(); o.parent = e; o.matrix_parent_inverse = Matrix.Identity(4); o.matrix_basis = Matrix.Translation(-piv) @ mw
    e.location = loc; e.scale = (scale,) * 3; e.rotation_euler = rot or (0, 0, math.radians(rz))
    if dark:
        for o in ms:
            for sl in o.material_slots:
                if not sl.material or sl.material.name in _cache: continue
                nt = sl.material.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if b and b.inputs['Base Color'].is_linked:
                    src = b.inputs['Base Color'].links[0].from_socket; h = nt.nodes.new('ShaderNodeHueSaturation')
                    h.inputs['Value'].default_value = dark[0]; h.inputs['Saturation'].default_value = dark[1]
                    nt.links.new(src, h.inputs['Color']); nt.links.new(h.outputs[0], b.inputs['Base Color'])
    return e

def group(name):
    vl = bpy.context.view_layer
    if name not in vl.lightgroups: vl.lightgroups.add(name=name)
    return name

def area(loc, target, size, power, color=(1, 1, 1), g='key', shape='RECTANGLE', size_y=None, spread=180, cam=False):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = shape; l.size = size; l.size_y = size_y or size; l.energy = power; l.color = color
    l.spread = math.radians(spread); o = link(bpy.data.objects.new('a', l)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = group(g); o.visible_camera = cam; return o

def point(loc, power, color=(1, 1, 1), r=.03, g='lamp'):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = color; l.shadow_soft_size = r
    o = link(bpy.data.objects.new('p', l)); o.location = loc; o.lightgroup = group(g); return o

def spot(loc, target, power, angle=60, blend=.5, color=(1, 1, 1), r=.03, g='lamp'):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.color = color; l.shadow_soft_size = r; l.spot_size = math.radians(angle); l.spot_blend = blend
    o = link(bpy.data.objects.new('s', l)); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = group(g); return o

def sun(direction, power, color=(1, 1, 1), angle=.6, g='sun'):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = color; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new('sun', l)); o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler(); o.lightgroup = group(g); return o

def world(color, strength, g='sky'):
    w = bpy.context.scene.world; n = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND')
    n.inputs[0].default_value = (*color, 1); n.inputs[1].default_value = strength; w.lightgroup = group(g)

def camera(loc, target=None, lens=35, rot=None, fstop=None, focus=None, shift=(0, 0)):
    c = bpy.data.cameras.new('c'); c.lens = lens; c.sensor_width = 36; c.shift_x, c.shift_y = shift; c.clip_start = .005; c.clip_end = 5000
    o = link(bpy.data.objects.new('c', c)); o.location = loc
    o.rotation_euler = rot or (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = focus
    bpy.context.scene.camera = o; return o

# ---- architecture ---------------------------------------------------------------------------
WHITE = lambda: mat('paint', (.62, .61, .57), .38, spec=.4)
def panel_door(w=.9, h=2.15, t=.045, m=None, handle=True, hside=1):
    """Two-panel painted door, hinge at x=0, returns an empty to place and rotate."""
    m = m or WHITE(); e = link(bpy.data.objects.new('door', None)); ps = []
    st, tr, mr, br = .115, .125, .2, .24; mz = .98
    ps += [bb(0, st, -t/2, t/2, 0, h, m, .004), bb(w - st, w, -t/2, t/2, 0, h, m, .004), bb(st, w - st, -t/2, t/2, h - tr, h, m, .004),
           bb(st, w - st, -t/2, t/2, mz - mr/2, mz + mr/2, m, .004), bb(st, w - st, -t/2, t/2, 0, br, m, .004)]
    for z0, z1 in ((br, mz - mr/2), (mz + mr/2, h - tr)):
        ps.append(bb(st - .005, w - st + .005, -.006, .006, z0 - .005, z1 + .005, m))
        for s in (-1, 1):
            y = s * .012
            for a in (bb(st, st + .02, y - .008, y + .008, z0, z1, m, .006), bb(w - st - .02, w - st, y - .008, y + .008, z0, z1, m, .006),
                      bb(st, w - st, y - .008, y + .008, z0, z0 + .02, m, .006), bb(st, w - st, y - .008, y + .008, z1 - .02, z1, m, .006)): ps.append(a)
    if handle:
        br_ = mat('brass', (.55, .38, .16), .28, 1)
        for s in (-1, 1):
            ps.append(cyl((w - st/2, s * (t/2 + .004), 1.03), .024, .008, br_, rot=(math.pi/2, 0, 0)))
            ps.append(cyl((w - st/2, s * (t/2 + .025), 1.03), .009, .05, br_, rot=(math.pi/2, 0, 0)))
            ps.append(cyl((w - st/2 - .05, s * (t/2 + .05), 1.03), .009, .12, br_, rot=(0, math.pi/2, 0), bevel=.004))
    for p in ps: p.parent = e
    return e

def wall_x(y, x0, x1, h, openings, m, t=.16, base=None, trim=None):
    """Wall in the x-z plane at y (thickness going +y) with rectangular openings [(x0,x1,z0,z1)]."""
    ops = sorted(openings); cur = x0
    for a, b, z0, z1 in ops:
        bb(cur, a, y, y + t, 0, h, m); bb(a, b, y, y + t, z1, h, m)
        if z0 > 0: bb(a, b, y, y + t, 0, z0, m)
        cur = b
    bb(cur, x1, y, y + t, 0, h, m)
    if trim:
        w = .105; d = .022
        for a, b, z0, z1 in ops:
            for yy in ((y - d, y + .001), (y + t - .001, y + t + d)):
                bb(a - w, a, *yy, z0, z1, trim, .005); bb(b, b + w, *yy, z0, z1, trim, .005); bb(a - w - .004, b + w + .004, yy[0] - .003, yy[1] + .003, z1, z1 + w, trim, .005)
                bb(a - w - .015, b + w + .015, yy[0] - .008, yy[1] + .008, z1 + w, z1 + w + .025, trim, .006)
            bb(a - .001, a + .018, y, y + t, z0, z1, trim); bb(b - .018, b + .001, y, y + t, z0, z1, trim); bb(a, b, y, y + t, z1 - .018, z1, trim)
    if base:
        cur = x0
        for a, b, z0, z1 in ops + [(x1, x1, 0, 0)]:
            if z0 == 0 or a == x1: bb(cur, a - (.105 if trim and a != x1 else 0), y - .018, y, 0, .17, base, .005); cur = b + (.105 if trim else 0)

def wall_y(x, y0, y1, h, openings, m, t=.16, base=None, trim=None, sgn=1):
    """Wall in the y-z plane; thickness goes sgn*x; openings [(y0,y1,z0,z1)]."""
    a_, b_ = sorted((x, x + sgn * t)); ops = sorted(openings); cur = y0
    for a, b, z0, z1 in ops:
        bb(a_, b_, cur, a, 0, h, m); bb(a_, b_, a, b, z1, h, m)
        if z0 > 0: bb(a_, b_, a, b, 0, z0, m)
        cur = b
    bb(a_, b_, cur, y1, 0, h, m); f = -sgn; w = .1
    if base:
        for p, q in [(y0, y1)]: bb(*sorted((x, x + f * .018)), p, q, 0, .17, base, .005)
    if trim:
        for a, b, z0, z1 in ops:
            xx = sorted((x - f * .001, x + f * .022))
            bb(*xx, a - w, a, z0 - .02, z1, trim, .005); bb(*xx, b, b + w, z0 - .02, z1, trim, .005); bb(xx[0] - .003, xx[1] + .003, a - w - .004, b + w + .004, z1, z1 + w, trim, .005)
            if z0 > 0: bb(*sorted((x - sgn * t * -.9, x + f * .07)), a - w - .02, b + w + .02, z0 - .035, z0, trim, .006)
            for p, q in ((a - .001, a + .015), (b - .015, b + .001)): bb(a_, b_, p, q, z0, z1, trim)

def sash_y(x, y0, y1, z0, z1, nx=2, nz=4, m=None, t=.04, bar=.024, fr=.055):
    m = m or WHITE()
    for a, b in ((y0, y0 + fr), (y1 - fr, y1)): bb(x - t/2, x + t/2, a, b, z0, z1, m, .004)
    for a, b in ((z0, z0 + fr * 1.3), (z1 - fr, z1)): bb(x - t/2, x + t/2, y0, y1, a, b, m, .004)
    for i in range(1, nx): c = y0 + (y1 - y0) * i / nx; k = bar * (2.4 if nx % 2 == 0 and i == nx // 2 else 1); bb(x - t/2, x + t/2, c - k/2, c + k/2, z0, z1, m, .004)
    for i in range(1, nz): c = z0 + (z1 - z0) * i / nz; bb(x - t/3, x + t/3, y0, y1, c - bar/2, c + bar/2, m, .003)

def curtain(p0, p1, z0, z1, m, folds=9, depth=.05, seed=0, gather=0.0):
    """Hanging cloth between two floor points, sinusoidal folds with noise."""
    rnd = random.Random(seed); p0, p1 = Vector((*p0, 0)), Vector((*p1, 0)); d = p1 - p0; nrm = Vector((-d.y, d.x, 0)).normalized()
    nu, nv = folds * 14, 24; ph_ = [rnd.uniform(0, 6.28) for _ in range(4)]; vs, fs = [], []
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            u = i / nu; a = math.sin(u * folds * 2 * math.pi + ph_[0] + .5 * math.sin(v * 2 + ph_[1])) + .35 * math.sin(u * folds * 4.3 * math.pi + ph_[2])
            q = p0 + d * (u + .012 * math.sin(v * 3 + u * 9)) + nrm * a * depth * (.75 + .35 * v); vs.append((q.x, q.y, z1 + (z0 - z1) * v))
    for j in range(nv):
        for i in range(nu): a = j * (nu + 1) + i; fs.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new('curtain'); me.from_pydata(vs, [], fs); me.update()
    for f in me.polygons: f.use_smooth = True
    me.materials.append(m); return link(bpy.data.objects.new('curtain', me))

def cloth_mat(color, trans=.35):
    m = bpy.data.materials.new('cloth'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); d = N.new('ShaderNodeBsdfDiffuse'); t = N.new('ShaderNodeBsdfTranslucent'); x = N.new('ShaderNodeMixShader')
    d.inputs[0].default_value = t.inputs[0].default_value = (*color, 1); x.inputs[0].default_value = trans
    L.new(d.outputs[0], x.inputs[1]); L.new(t.outputs[0], x.inputs[2]); L.new(x.outputs[0], out.inputs[0]); return m

# ---- rendering ------------------------------------------------------------------------------
def thin_glass():
    """Architectural glass: lets light through without caustics."""
    m = bpy.data.materials.new('thin'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    f = N.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .35; t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.93, .95, .94, 1); g = N.new('ShaderNodeBsdfAnisotropic'); g.inputs['Roughness'].default_value = .02
    x = N.new('ShaderNodeMixShader'); L.new(f.outputs['Facing'], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], out.inputs[0]); return m

def liquid(color, tr=.45):
    """Coloured drink that glows a little when light passes behind it."""
    m = bpy.data.materials.new('liq'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; out = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    a = N.new('ShaderNodeBsdfTransparent'); a.inputs[0].default_value = (*color, 1); b = N.new('ShaderNodeBsdfTranslucent'); b.inputs[0].default_value = (*color, 1); x = N.new('ShaderNodeMixShader'); x.inputs[0].default_value = tr
    L.new(a.outputs[0], x.inputs[1]); L.new(b.outputs[0], x.inputs[2]); L.new(x.outputs[0], out.inputs[0]); return m

def render(name, w=2304, h=1296, spp=96, bounces=6, out='/opt/work/exr', clamp=4.0, caustics=False, threads=0):
    s = bpy.context.scene; vl = bpy.context.view_layer; c = s.cycles
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = False
    c.max_bounces = 16; c.diffuse_bounces = min(bounces, 5); c.glossy_bounces = 5; c.transmission_bounces = 14; c.transparent_max_bounces = 12
    c.sample_clamp_indirect = clamp; c.caustics_reflective = c.caustics_refractive = caustics; c.blur_glossy = .5
    c.use_light_tree = True; c.pixel_filter_type = 'BLACKMAN_HARRIS'; c.filter_width = 1.5
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    vl.use_pass_z = True; vl.cycles.denoising_store_passes = True
    im = s.render.image_settings
    try: im.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '32'; im.exr_codec = 'ZIP'
    os.makedirs(out, exist_ok=True); p = f'{out}/{name}_raw.exr'; s.render.filepath = p; s.render.use_file_extension = True
    s.view_settings.view_transform = 'Raw' if 'Raw' in [x.name for x in s.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
    t = time.time(); bpy.ops.render.render(write_still=True); el = time.time() - t
    cam = s.camera; K = dict(lens=cam.data.lens, w=w, h=h, M=[list(r) for r in cam.matrix_world], shift=(cam.data.shift_x, cam.data.shift_y))
    pack(p, f'{out}/{name}.npz', K); os.remove(p); print(f'RENDER {name} {el:.0f}s total {time.time()-t:.0f}s', flush=True)

def pack(p, dst, K):
    import OpenEXR; from oidn2 import denoise
    ch = {k: v for q in OpenEXR.File(p, separate_channels=True).parts for k, v in q.channels.items()}; G = {}
    def get(prefix, comps):
        for sep in ('ViewLayer.', 'View Layer.', ''):
            ks = [f'{sep}{prefix}.{c}' for c in comps]
            if all(k in ch for k in ks): return np.stack([np.asarray(ch[k].pixels, np.float32) for k in ks], -1)
        return None
    alb, nrm = get('Denoising Albedo', 'RGB'), get('Denoising Normal', 'XYZ'); z = get('Depth', 'Z')
    for k in ch:
        if 'Combined_' in k and k.endswith('.R'):
            g = k[:-2].split('Combined_')[1]; pre = k[:-2]; a = np.stack([np.asarray(ch[pre + '.' + c].pixels, np.float32) for c in 'RGB'], -1)
            if a.max() > 0: G['g_' + g] = denoise(a, alb, nrm).astype(np.float16)
    if not G: G['g_all'] = denoise(get('Combined', 'RGB'), alb, nrm).astype(np.float16)
    np.savez(dst, depth=z[..., 0].astype(np.float32), cam=np.array([repr(K)]), **G)
