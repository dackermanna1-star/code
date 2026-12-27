"""140 Lawrence Ave + 122 Lawrence Ave, Brooklyn. Units in the code are feet; the scene is metres.
Local axes: x runs along Lawrence Ave (towards 122), y runs back from the street, z is up from the sidewalk.
Origin = street corner of 140's side wall."""
import bpy, math, random, json, sys, os
import numpy as np
FT = 0.3048
HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'tex'); os.makedirs(TEX, exist_ok=True)
random.seed(5423); rng = np.random.default_rng(5423)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------------------------------------------------------------- textures
def save(name, a, data=False):
    h, w = a.shape[:2]
    if a.ndim == 2: a = np.repeat(a[..., None], 3, 2)
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(np.dstack([a, np.ones((h, w))])[::-1].astype(np.float32).ravel())
    img.filepath_raw = os.path.join(TEX, name + '.png'); img.file_format = 'PNG'; img.save()
    im = bpy.data.images.load(img.filepath_raw)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im

def noise(n, cells):
    g = rng.random((cells, cells)); g = np.pad(g, (0, 1), mode='wrap')
    t = np.linspace(0, cells, n, endpoint=False); i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    a = g[np.ix_(i, i)]; b = g[np.ix_(i, i + 1)]; c = g[np.ix_(i + 1, i)]; d = g[np.ix_(i + 1, i + 1)]
    fx = f[None, :]; fy = f[:, None]
    return a*(1-fx)*(1-fy) + b*fx*(1-fy) + c*(1-fx)*fy + d*fx*fy

def courses(name, n, cols, rows, joint, base, var, mortar, tint=None, edge=0.0):
    """Running-bond brick or shingle, colour + height map. var = per-unit brightness spread."""
    yy, xx = np.mgrid[0:n, 0:n]
    r = (yy * rows // n); fy = (yy * rows / n) % 1
    sx = xx * cols / n + 0.5 * (r % 2); c = (sx.astype(int)) % cols; fx = sx % 1
    jx = joint[0] * cols / n; jy = joint[1] * rows / n
    dx = np.minimum(fx, 1 - fx) / jx; dy = np.minimum(fy, 1 - fy) / jy
    m = np.clip(np.minimum(dx, dy) - 0.5, 0, 1)
    tone = 1 + var * (rng.random((rows, cols)) - .5) * 2
    hue = rng.random((rows, cols))
    t = tone[r, c][..., None]; h = hue[r, c][..., None]
    base = np.array(base); col = base * t
    if tint is not None: col = col * (1 - .55 * (h > .72)) + np.array(tint) * t * .55 * (h > .72)
    fine = (.86 + .28 * noise(n, 256))[..., None] * (.93 + .14 * noise(n, 16))[..., None]
    col = col * fine
    if edge: col = col * (1 - edge * np.clip(1 - fy * 7, 0, 1))[..., None]
    out = np.array(mortar) * fine * (1 - m[..., None]) + col * m[..., None]
    hgt = m * .75 + .25 * noise(n, 256)
    if edge: hgt = m * .3 + .6 * (1 - fy)
    return save(name + '_col', np.clip(out, 0, 1)), save(name + '_hgt', np.clip(hgt, 0, 1), True)

T_brick = courses('brick', 2048, 12, 36, (5, 5), (.445, .35, .26), .12, (.46, .425, .36), (.35, .262, .195))
T_shing = courses('shingle', 2048, 9, 14, (3, 3), (.53, .515, .465), .075, (.30, .285, .255), (.47, .45, .40), edge=.4)
T_roof = courses('roofing', 1024, 12, 18, (3, 3), (.17, .155, .15), .22, (.07, .07, .07), (.23, .20, .18), edge=.45)

def mk_flat(name, base, spread, cells):
    n = 1024; a = np.zeros((n, n)); w = 1.0; tot = 0
    for c in cells: a += w * noise(n, c); tot += w; w *= .6
    a = a / tot
    return save(name, np.clip(np.array(base) * (1 + spread * (a[..., None] - .5) * 2), 0, 1)), save(name + '_h', a, True)
T_asph = mk_flat('asphalt', (.185, .185, .19), .55, (6, 24, 256, 400))
T_conc = mk_flat('concrete', (.60, .585, .55), .28, (5, 18, 128, 300))
T_grass = mk_flat('grass', (.235, .25, .15), .6, (12, 60, 256, 500))
def ctx_tex(name, base):
    n = 512; a = np.array(base) * (.9 + .2 * noise(n, 128))[..., None] * (.92 + .16 * noise(n, 6))[..., None]
    y, x = np.mgrid[0:n, 0:n] / n; z = 1 - y
    a[(x > .31) & (x < .69) & (z > .25) & (z < .78)] = (.62, .60, .55); a[(x > .345) & (x < .655) & (z > .285) & (z < .75)] = (.10, .11, .12)
    a[(x > .345) & (x < .655) & (abs(z - .52) < .014)] = (.6, .58, .54); a[(x > .345) & (x < .655) & (z > .60) & (z < .75)] *= 2.6
    return save(name, np.clip(a, 0, 1)), None
T_c = [ctx_tex('ctx%d' % i, b) for i, b in enumerate([(.47, .33, .26), (.56, .47, .37), (.42, .36, .31), (.60, .56, .50)])]
T_lime = mk_flat('limestone', (.66, .63, .57), .20, (4, 12, 60, 200))
# chain link: alpha mask of crossed wires
n = 256; yy, xx = np.mgrid[0:n, 0:n]
wire = (np.minimum((xx + yy) % 128, 128 - (xx + yy) % 128) < 5) | (np.minimum((xx - yy) % 128, 128 - (xx - yy) % 128) < 5)
T_link = save('link', wire.astype(float), True)

# ---------------------------------------------------------------- materials
MATS = {}; TILE = {}
def mat(name, col=(.5, .5, .5), rough=.7, metal=0., tex=None, tile=8., bump=0., mottle=0., alpha=None, spec=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex[0]; src = t.outputs['Color']
        if mottle:   # large soft staining so the tile never reads as a repeat
            g = nt.nodes.new('ShaderNodeNewGeometry'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.35, .35, .12)
            no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 5
            nt.links.new(g.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], no.inputs['Vector'])
            mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .3; mr.inputs['From Max'].default_value = .7
            mr.inputs['To Min'].default_value = 1 - mottle; mr.inputs['To Max'].default_value = 1 + mottle * .5
            nt.links.new(no.outputs[0], mr.inputs['Value'])
            vm = nt.nodes.new('ShaderNodeVectorMath'); vm.operation = 'SCALE'
            nt.links.new(src, vm.inputs[0]); nt.links.new(mr.outputs[0], vm.inputs['Scale']); src = vm.outputs[0]
        nt.links.new(src, b.inputs['Base Color'])
        if bump:
            h = nt.nodes.new('ShaderNodeTexImage'); h.image = tex[1]
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, bump); bp.inputs['Distance'].default_value = .012 * bump
            nt.links.new(h.outputs['Color'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    if alpha:
        a = nt.nodes.new('ShaderNodeTexImage'); a.image = alpha; nt.links.new(a.outputs['Color'], b.inputs['Alpha'])
    MATS[name] = m; TILE[name] = tile; return m

mat('brick', tex=T_brick, tile=8, rough=.9, bump=.8, mottle=.22)
mat('brick_in', tex=T_brick, tile=8, rough=.9, bump=.5)
mat('shingle', tex=T_shing, tile=8, rough=.88, bump=.8, mottle=.18)
mat('roofing', tex=T_roof, tile=8, rough=.95, bump=.8, mottle=.2)
mat('asphalt', tex=T_asph, tile=26, rough=.93, bump=.4)
mat('concrete', tex=T_conc, tile=20, rough=.92, bump=.25, mottle=.15)
mat('grass', tex=T_grass, tile=9, rough=1, bump=1)
mat('limestone', tex=T_lime, tile=16, rough=.85, bump=.2, mottle=.18)
mat('fascia', (.215, .178, .122), .6, .05)
mat('coping', (.29, .25, .185), .55, .2)
mat('soffit', (.075, .06, .05), .8)
mat('bronze', (.045, .038, .032), .4, .6)
mat('alum', (.60, .60, .58), .38, .7)
mat('galv', (.42, .43, .43), .45, .75)
mat('ac_light', (.70, .67, .60), .5)
mat('ac_dull', (.115, .092, .068), .6)
mat('ac_dark', (.045, .04, .035), .7)
mat('curtain', (.74, .71, .64), .95)
mat('curtain2', (.50, .42, .33), .95)
mat('blind', (.66, .65, .60), .8)
mat('room', (.020, .018, .016), 1)
mat('glassblock', (.80, .84, .80), .18)
mat('white', (.74, .73, .69), .6)
mat('white_old', (.60, .59, .54), .7)
mat('trim_dark', (.05, .038, .03), .6)
mat('deck', (.21, .20, .19), .8)
mat('gravel', tex=T_asph, tile=9, rough=1, bump=1)
mat('sign', (.80, .80, .78), .4)
mat('sign_red', (.45, .03, .03), .4)
mat('black', (.012, .012, .013), .5)
mat('tyre', (.018, .018, .019), .85)
mat('leaf', (.055, .105, .028), .7)
mat('leaf2', (.075, .13, .035), .7)
mat('bark', (.10, .075, .055), .95)
mat('car_silver', (.40, .41, .42), .28, .75)
mat('car_blue', (.035, .06, .11), .25, .4)
mat('car_cream', (.52, .46, .34), .3, .1)
mat('lens_red', (.32, .015, .012), .25)
mat('lamp_glass', (.75, .76, .72), .15)
mat('ctx_wall', (.33, .235, .185), .95)
[mat('ctx%d' % i, tex=t, tile=10, rough=.95) for i, t in enumerate(T_c)]
mat('ctx_roof', (.16, .155, .15), .95)
mat('terracotta', (.40, .20, .13), .85)
mat('yellow', (.60, .42, .05), .8)
m = mat('link', (.42, .43, .43), .5, .7, alpha=T_link, tile=.9)
# window glass: see-through straight on, mirror-like at an angle
m = bpy.data.materials.new('glass'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
o = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
gl = nt.nodes.new('ShaderNodeBsdfGlossy'); fr = nt.nodes.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.5
tr.inputs['Color'].default_value = (.80, .84, .83, 1); gl.inputs['Roughness'].default_value = .015
nt.links.new(fr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
MATS['glass'] = m; TILE['glass'] = 8.

# ---------------------------------------------------------------- mesh helpers
G = {}; GROUP = 'site'
def quad(mt, pts, n=None):
    a, b, c = (np.array(p, float) for p in pts[:3]); k = np.cross(b - a, c - b)
    if n is not None and np.dot(k, n) < 0: pts = pts[::-1]; k = -k
    v, f, u = G.setdefault((GROUP, mt), ([], [], [])); i = len(v)
    v.extend(tuple(p) for p in pts); f.append(tuple(range(i, i + len(pts))))
    k = abs(k); t = TILE[mt]
    if k[2] >= max(k[0], k[1]) * 1.2: u.extend((p[0] / t, p[1] / t) for p in pts)
    elif k[0] > k[1]: u.extend((p[1] / t, p[2] / t) for p in pts)
    else: u.extend((p[0] / t, p[2] / t) for p in pts)

class Frame:
    """u along the wall, w out of the wall, z up."""
    def __init__(s, o, u, n): s.o, s.u, s.n = np.array(o, float), np.array(u, float), np.array(n, float)
    def p(s, u, w, z): return tuple(s.o + s.u * u + s.n * w + np.array([0, 0, z]))
    def v(s, u, w, z): return s.u * u + s.n * w + np.array([0, 0, z])
WORLD = Frame((0, 0, 0), (1, 0, 0), (0, 1, 0))
def box(mt, F, u0, u1, w0, w1, z0, z1):
    p = F.p
    quad(mt, [p(u0,w1,z0), p(u1,w1,z0), p(u1,w1,z1), p(u0,w1,z1)], F.v(0,1,0)); quad(mt, [p(u0,w0,z0), p(u1,w0,z0), p(u1,w0,z1), p(u0,w0,z1)], F.v(0,-1,0))
    quad(mt, [p(u0,w0,z0), p(u0,w1,z0), p(u0,w1,z1), p(u0,w0,z1)], F.v(-1,0,0)); quad(mt, [p(u1,w0,z0), p(u1,w1,z0), p(u1,w1,z1), p(u1,w0,z1)], F.v(1,0,0))
    quad(mt, [p(u0,w0,z1), p(u1,w0,z1), p(u1,w1,z1), p(u0,w1,z1)], F.v(0,0,1)); quad(mt, [p(u0,w0,z0), p(u1,w0,z0), p(u1,w1,z0), p(u0,w1,z0)], F.v(0,0,-1))
def tube(mt, a, b, r0, r1=None, seg=12, cap=True):
    a, b = np.array(a, float), np.array(b, float); r1 = r0 if r1 is None else r1
    d = b - a; d /= np.linalg.norm(d); e = np.cross(d, [0, 0, 1] if abs(d[2]) < .9 else [1, 0, 0]); e /= np.linalg.norm(e); g = np.cross(d, e)
    ring = [e * math.cos(t) + g * math.sin(t) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False)]
    for i in range(seg):
        q, s = ring[i], ring[(i + 1) % seg]
        quad(mt, [a + q * r0, a + s * r0, b + s * r1, b + q * r1], q + s)
    if cap: quad(mt, [a + q * r0 for q in ring], -d); quad(mt, [b + q * r1 for q in ring], d)
def wall(F, mt, u0, u1, z0, z1, holes, rev=.55, revmat=None):
    us = sorted({u0, u1, *[h[0] for h in holes], *[h[1] for h in holes]}); zs = sorted({z0, z1, *[h[2] for h in holes], *[h[3] for h in holes]})
    for a, b in zip(us, us[1:]):
        for c, d in zip(zs, zs[1:]):
            mu, mz = (a + b) / 2, (c + d) / 2
            if any(h[0] < mu < h[1] and h[2] < mz < h[3] for h in holes): continue
            quad(mt, [F.p(a,0,c), F.p(b,0,c), F.p(b,0,d), F.p(a,0,d)], F.n)
    r = revmat or mt
    for a, b, c, d in holes:
        quad(r, [F.p(a,0,c), F.p(a,-rev,c), F.p(a,-rev,d), F.p(a,0,d)], F.v(1,0,0)); quad(r, [F.p(b,0,c), F.p(b,-rev,c), F.p(b,-rev,d), F.p(b,0,d)], F.v(-1,0,0))
        quad(r, [F.p(a,0,d), F.p(b,0,d), F.p(b,-rev,d), F.p(a,-rev,d)], (0,0,-1)); quad(r, [F.p(a,0,c), F.p(b,0,c), F.p(b,-rev,c), F.p(a,-rev,c)], (0,0,1))
def slider(F, a, b, c, d, rev, cover, fr='bronze'):
    """Two-pane sliding window. cover = (pane 0/1/2=both/None, material, how far down 0..1)"""
    t = .16; w = -rev
    box(fr, F, a, b, w-.1, w+.12, c, c+t); box(fr, F, a, b, w-.1, w+.12, d-t, d); box(fr, F, a, a+t, w-.1, w+.12, c+t, d-t); box(fr, F, b-t, b, w-.1, w+.12, c+t, d-t)
    m = (a + b) / 2; box(fr, F, m-.1, m+.1, w-.08, w+.14, c+t, d-t)
    quad('glass', [F.p(a+t,w,c+t), F.p(m,w,c+t), F.p(m,w,d-t), F.p(a+t,w,d-t)], F.n); quad('glass', [F.p(m,w+.05,c+t), F.p(b-t,w+.05,c+t), F.p(b-t,w+.05,d-t), F.p(m,w+.05,d-t)], F.n)
    if cover:
        s, mt, k = cover; lo, hi = [(a, m), (m, b), (a, b)][s]; bot = d - (d - c) * k
        if mt == 'blind':
            z = d - .1
            while z > bot: quad(mt, [F.p(lo,w-.32,z), F.p(hi,w-.32,z), F.p(hi,w-.42,z-.13), F.p(lo,w-.42,z-.13)], F.n); z -= .17
        else:   # pleated curtain
            k_ = max(4, int((hi - lo) / .22)); xs = np.linspace(lo, hi, k_ + 1)
            for i in range(k_):
                q = -.38 - .12 * (i % 2); q2 = -.38 - .12 * ((i + 1) % 2)
                quad(mt, [F.p(xs[i],w+q,bot), F.p(xs[i+1],w+q2,bot), F.p(xs[i+1],w+q2,d), F.p(xs[i],w+q,d)], F.n)
def ptac(F, uc, top, mt):
    a, b, z0, z1 = uc - 1.8, uc + 1.8, top - 1.3, top
    box(mt, F, a, b, 0, .34, z0, z0+.12); box(mt, F, a, b, 0, .34, z1-.12, z1); box(mt, F, a, a+.12, 0, .34, z0+.12, z1-.12); box(mt, F, b-.12, b, 0, .34, z0+.12, z1-.12)
    quad('ac_dark', [F.p(a,.05,z0), F.p(b,.05,z0), F.p(b,.05,z1), F.p(a,.05,z1)], F.n)
    z = z0 + .17
    while z < z1 - .16: quad(mt, [F.p(a+.12,.31,z), F.p(b-.12,.31,z), F.p(b-.12,.2,z+.1), F.p(a+.12,.2,z+.1)], F.n); z += .125
def rail(mt, a, b, r=.06): tube(mt, a, b, r, seg=8)

# ================================================================ 140 LAWRENCE AVE
GROUP = 'b140'
W, D, TOP, DECK = 148.1, 65.6, 56.2, 53.9        # city 3D model + footprint roof height
FLOOR, HEAD, WH, WW = 8.8, 8.0, 4.5, 5.4
BAYS = [3.4, 14.6, 27.0, 38.2, 51.5, 62.0, 71.5, 81.2, 92.0, 102.2, 111.8, 122.6, 133.4, 144.4]   # measured on the flattened photo
# air-conditioner sleeves that show bright in the photo, by floor (6 = top), bays counted from the 122 side
BRIGHT = {6: {2,3,4,5,8,9,10,12,13,14}, 5: {2,3,4,5,6,8,10,11,12,14}, 4: {1,2,3,4,5,11,14}, 3: {1,2,4,6,8,9,11}, 2: {1,2,4,10,12}, 1: set()}
front = Frame((0, 0, 0), (-1, 0, 0), (0, -1, 0)); side = Frame((0, 0, 0), (0, 1, 0), (1, 0, 0))
back = Frame((-W, D, 0), (1, 0, 0), (0, 1, 0)); far = Frame((-W, D, 0), (0, -1, 0), (-1, 0, 0))
ENT = (82.6, 101.6)                                # entrance under the canopy
def cover(fl, bay):
    if fl >= 2 and bay in (1, 2): return (0, 'curtain', 1)            # bright right-hand panes near the corner in the photo
    r = random.random()
    if r < .30: return (random.choice((0, 1)), 'curtain', 1)
    if r < .52: return (2, 'blind', random.choice((.35, .5, .7, 1)))
    if r < .64: return (2, 'curtain2', 1)
    if r < .72: return (2, 'curtain', 1)
def facade(F, bays, bright, ent=None):
    holes = []
    for fl in range(1, 7):
        h = HEAD + FLOOR * (fl - 1)
        for i, s in enumerate(bays, 1):
            if fl == 1 and ent and ent[0] - 3 < s < ent[1] + 3: continue
            hole = (s - WW/2, s + WW/2, h - WH, h); holes.append(hole)
            slider(F, *hole, .55, cover(fl, i))
            box('coping', F, hole[0] - .1, hole[1] + .1, -.5, .12, hole[2] - .18, hole[2])
            ptac(F, s, hole[2] - .32, 'ac_light' if i in bright.get(fl, ()) else 'ac_dull')
    if ent: holes.append((ent[0], ent[1], .5, 8.6))
    wall(F, 'brick', 0, W, 0, TOP - 3.5, holes, .55)
    quad('room', [F.p(0,-3.2,0), F.p(W,-3.2,0), F.p(W,-3.2,DECK-.5), F.p(0,-3.2,DECK-.5)], F.n)
facade(front, BAYS, BRIGHT, ENT)
facade(back, [W - b for b in BAYS], {f: {i for i in range(1, 15) if random.random() < .5} for f in range(1, 7)})   # back is a guess
# side wall facing 122: five stair slits, a service door and a low slit, all read off the photo
sl = [(34.6, 36.2, 46.4 - FLOOR * k, 51.4 - FLOOR * k) for k in range(5)]; door = (28.8, 33.2, 0.1, 7.6); low = (37.6, 39.2, 2.4, 7.4)
wall(side, 'brick', 0, D, 0, TOP - 3.5, sl + [door, low], .4)
for k, (a, b, c, d) in enumerate(sl + [low]):
    lit = k < 4
    quad('glassblock' if lit else 'room', [side.p(a,-.3,c), side.p(b,-.3,c), side.p(b,-.3,d), side.p(a,-.3,d)], side.n)
    if lit:
        for z in np.arange(c, d + .01, .62): box('white_old', side, a, b, -.32, -.26, z - .03, z + .03)
        box('white_old', side, (a+b)/2 - .03, (a+b)/2 + .03, -.32, -.26, c, d)
    else:
        quad('glass', [side.p(a,-.25,c), side.p(b,-.25,c), side.p(b,-.25,d), side.p(a,-.25,d)], side.n); box('bronze', side, a, b, -.3, -.2, (c+d)/2 - .06, (c+d)/2 + .06)
    box('coping', side, a - .1, b + .1, -.35, .1, c - .16, c)
box('bronze', side, door[0], door[1], -.4, -.32, 0, door[3]); box('alum', side, door[0] + .4, door[0] + .6, -.32, -.2, 3.2, 3.9)
box('bronze', side, door[0] - .15, door[0], -.4, .04, 0, door[3] + .15); box('bronze', side, door[1], door[1] + .15, -.4, .04, 0, door[3] + .15); box('bronze', side, door[0], door[1], -.4, .04, door[3], door[3] + .15)
box('alum', side, 30.6, 31.4, 0, .45, 8.6, 9.2); box('lamp_glass', side, 30.7, 31.3, .1, .4, 8.35, 8.6)
wall(far, 'brick', 0, D, 0, TOP - 3.5, [])
# overhanging fascia band with a dark soffit, as in the photo
OV = 1.0; b0, b1 = TOP - 3.7, TOP
def band(x0, x1, y0, y1, z0, z1, mt, t=1.6):
    box(mt, WORLD, x0, x1, y0, y0 + t, z0, z1); box(mt, WORLD, x0, x1, y1 - t, y1, z0, z1); box(mt, WORLD, x0, x0 + t, y0 + t, y1 - t, z0, z1); box(mt, WORLD, x1 - t, x1, y0 + t, y1 - t, z0, z1)
band(-W, OV, -OV, D + OV, b0, b1, 'fascia'); band(-W, OV - .05, -OV + .05, D + OV - .05, b0 - .06, b0, 'soffit', 1.5)
band(-W, OV + .12, -OV - .12, D + OV + .12, b1, b1 + .22, 'coping', 1.9); band(-W, OV + .06, -OV - .06, D + OV + .06, b0, b0 + .25, 'coping', .3)
for s in np.arange(0, W, 10.0): box('coping', front, s, s + .07, OV, OV + .025, b0 + .25, b1)
for s in np.arange(6, D, 10.0): box('coping', side, s, s + .07, OV, OV + .025, b0 + .25, b1)
quad('gravel', [(-W, 0, DECK), (0, 0, DECK), (0, D, DECK), (-W, D, DECK)], (0, 0, 1))
# rooftop structures: exact outlines from the city 3D model
loc = json.load(open(os.path.join(HERE, 'data/local.json')))
def prism(poly, z0, z1, side_m, top_m):
    p = [(a, b) for a, b, *_ in poly]; p = p[:-1] if math.dist(p[0], p[-1]) < .01 else p
    A = sum(p[i][0]*p[(i+1)%len(p)][1] - p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))
    if A < 0: p = p[::-1]
    for i in range(len(p)):
        a, b = p[i], p[(i+1) % len(p)]; quad(side_m, [(*a, z0), (*b, z0), (*b, z1), (*a, z1)], (b[1]-a[1], a[0]-b[0], 0))
    quad(top_m, [(*q, z1) for q in p], (0, 0, 1))
def inset(poly, k):
    p = np.array([q[:2] for q in poly]); c = p[:-1].mean(0); return [tuple(c + (q - c) * k) for q in p]
for kind, poly in loc['3127901']:
    if kind == 'RoofSurface' and poly[0][2] > 60:
        z = poly[0][2]; prism(poly, DECK, z, 'brick', 'ctx_roof'); prism(inset(poly, 1.025), z - .5, z + .15, 'coping', 'ctx_roof')
# rooftop plant (typical items, not visible in the photo)
for x, y, w, d, h in ((-46, 34, 9, 6, 5), (-60, 34, 9, 6, 5), (-88, 40, 5, 5, 3.4), (-112, 30, 5, 5, 3.4)):
    box('galv', WORLD, x, x + w, y, y + d, DECK + .8, DECK + .8 + h); box('ac_dark', WORLD, x + .4, x + w - .4, y - .03, y, DECK + 1.4, DECK + .4 + h)
    for q in (x + .3, x + w - .7): box('bronze', WORLD, q, q + .4, y + .3, y + d - .3, DECK, DECK + .8)
    tube('ac_dark', (x + w/2, y + d/2, DECK + .8 + h), (x + w/2, y + d/2, DECK + 1.2 + h), min(w, d) * .36, seg=24)
for i in range(11):
    x, y = -12 - i * 12.6, 16 + 30 * (i % 2); tube('galv', (x, y, DECK), (x, y, DECK + 2.4), .28); tube('galv', (x, y, DECK + 2.4), (x, y, DECK + 2.7), .5, .1)
# entrance: dark projecting canopy, glazed doors behind
e0, e1 = ENT
box('trim_dark', front, e0 - 1.2, e1 + 1.2, 0, 8.4, 9.0, 11.3); box('coping', front, e0 - 1.3, e1 + 1.3, 0, 8.5, 11.3, 11.5)
for u in (e0 + 4, (e0 + e1)/2, e1 - 4):
    for w_ in (2.4, 5.8): box('lamp_glass', front, u - .45, u + .45, w_ - .45, w_ + .45, 8.96, 9.0)
for u in (e0 - .6, e1 + .1): box('brick', front, u - .4, u + .9, 6.9, 8.2, 0, 9.0)
box('concrete', front, e0 - 1.2, e1 + 1.2, -.6, 8.4, 0, .5)
n_ = 6; st = (e1 - e0) / n_
quad('glass', [front.p(e0,-.5,.5), front.p(e1,-.5,.5), front.p(e1,-.5,8.6), front.p(e0,-.5,8.6)], front.n)
for i in range(n_ + 1): box('bronze', front, e0 + i*st - .12, e0 + i*st + .12, -.62, -.38, .5, 8.6)
for z in (.5, 7.1, 8.4): box('bronze', front, e0, e1, -.62, -.38, z, z + .2)
for i in (2, 3): box('alum', front, e0 + (3)*st + (-.55 if i == 2 else .4), e0 + 3*st + (-.4 if i == 2 else .55), -.36, -.2, 3, 5)
quad('curtain2', [front.p(e0,-3,.5), front.p(e1,-3,.5), front.p(e1,-3,8.6), front.p(e0,-3,8.6)], front.n)
# low planting bed + railing along the front
for a, b in ((1.5, e0 - 3), (e1 + 3, W - 1)):
    box('concrete', front, a, b, 2.6, 3.0, 0, .55); quad('grass', [front.p(a,0,.4), front.p(b,0,.4), front.p(b,2.6,.4), front.p(a,2.6,.4)], (0, 0, 1))

# ================================================================ 122 LAWRENCE AVE
GROUP = 'h122'
X0, X1, Y0, Y1 = 29.8, 49.9, 14.2, 38.2; EAVE, RIDGE = 16.6, 25.8; XM = (X0 + X1) / 2; HF = 2.4
hf = Frame((X0, Y0, 0), (1, 0, 0), (0, -1, 0)); hl = Frame((X0, Y1, 0), (0, -1, 0), (-1, 0, 0)); hr = Frame((X1, Y0, 0), (0, 1, 0), (1, 0, 0)); hb = Frame((X1, Y1, 0), (-1, 0, 0), (0, 1, 0))
HW = X1 - X0
def dh(F, a, b, c, d, trim='trim_dark', sash='white', shade=.45, ac=False):
    """Double-hung sash window with wide dark casing."""
    t = .42
    box(trim, F, a-t, b+t, -.05, .14, d, d+t+.1); box(trim, F, a-t-.1, b+t+.1, -.05, .3, c-.25, c); box(trim, F, a-t, a, -.05, .14, c, d); box(trim, F, b, b+t, -.05, .14, c, d)
    s = .17; m = (c + d) / 2
    for z0, z1, w in ((m-.05, d, -.12), (c, m+.1, -.24)):
        box(sash, F, a, b, w-.08, w, z0, z0+s); box(sash, F, a, b, w-.08, w, z1-s, z1); box(sash, F, a, a+s, w-.08, w, z0, z1); box(sash, F, b-s, b, w-.08, w, z0, z1)
        quad('glass', [F.p(a+s,w-.04,z0+s), F.p(b-s,w-.04,z0+s), F.p(b-s,w-.04,z1-s), F.p(a+s,w-.04,z1-s)], F.n)
    quad('blind', [F.p(a,-.5,d-(d-c)*shade), F.p(b,-.5,d-(d-c)*shade), F.p(b,-.5,d), F.p(a,-.5,d)], F.n)
    quad('room', [F.p(a-.5,-1.6,c-.5), F.p(b+.5,-1.6,c-.5), F.p(b+.5,-1.6,d+.5), F.p(a-.5,-1.6,d+.5)], F.n)
    if ac:
        box('ac_dull', F, a+.15, b-.15, -.1, 1.35, c+.05, c+1.35)
        for i in range(7): box('ac_dark', F, a+.3, b-.3, 1.35, 1.37, c+.2+i*.16, c+.27+i*.16)
g_up = [(6.1, 8.6, 15.6, 19.9), (11.5, 14.0, 15.6, 19.9)]                 # two gable windows, the right one with an A/C
g_dn = [(3.8, 6.6, 4.9, 9.9), (9.2, 12.0, 4.9, 9.9)]; g_door = (15.4, 18.4, HF, 9.4)
wall(hf, 'shingle', 0, HW, HF, EAVE, g_dn + [g_door], .3, 'trim_dark')
# gable triangle, cut around its windows
zs = sorted({EAVE, RIDGE, 20.0, 20.4}); half = HW / 2
def gx(z): return (z - EAVE) / (RIDGE - EAVE) * half
def gable(F, holes):
    cz = sorted({EAVE, RIDGE - .001, *[max(EAVE, h[2]) for h in holes], *[h[3] for h in holes]})
    for a, b in zip(cz, cz[1:]):
        cuts = [0.] + [q for h in sorted(holes) if h[2] < (a+b)/2 < h[3] for q in h[:2]] + [HW]
        for l, r in zip(cuts[::2], cuts[1::2]):
            la, lb = (gx(a), gx(b)) if l == 0 else (l, l); ra, rb = (HW - gx(a), HW - gx(b)) if r == HW else (r, r)
            quad('shingle', [F.p(la,0,a), F.p(ra,0,a), F.p(rb,0,b), F.p(lb,0,b)], F.n)
G_UP = [(a, b, c + 1.1, d + 1.1) for a, b, c, d in g_up]; gable(hf, G_UP); gable(hb, [])
dh(hf, *G_UP[0], shade=.35); dh(hf, *G_UP[1], shade=.3, ac=True)
dh(hf, *g_dn[0], shade=.4); dh(hf, *g_dn[1], shade=.5)
s_l = [(5, 7.4, 5.2, 10.6), (14.5, 16.9, 5.2, 10.6)]; wall(hl, 'shingle', 0, Y1-Y0, HF, EAVE, s_l, .3, 'trim_dark'); [dh(hl, *h, shade=.6) for h in s_l]
wall(hr, 'shingle', 0, Y1-Y0, HF, EAVE, s_l, .3, 'trim_dark'); [dh(hr, *h, shade=.5) for h in s_l]
wall(hb, 'shingle', 0, HW, HF, EAVE, [])
band(X0 - .12, X1 + .12, Y0 - .12, Y1 + .12, 0, HF, 'concrete', .8); band(X0 - .2, X1 + .2, Y0 - .2, Y1 + .2, HF - .05, HF + .3, 'trim_dark', .5)
# front door + white storm door
a, b, c, d = g_door
box('trim_dark', hf, a - .4, a, -.1, .16, c, d + .4); box('trim_dark', hf, b, b + .4, -.1, .16, c, d + .4); box('trim_dark', hf, a, b, -.1, .16, d, d + .4)
box('trim_dark', hf, a, b, -.35, -.28, c, d)
box('white', hf, a, b, -.12, -.02, c, c + 2.6); box('white', hf, a, a + .35, -.12, -.02, c, d); box('white', hf, b - .35, b, -.12, -.02, c, d); box('white', hf, a, b, -.12, -.02, d - .35, d); box('white', hf, a, b, -.12, -.02, c + 4.6, c + 4.8)
quad('glass', [hf.p(a,-.07,c+2.6), hf.p(b,-.07,c+2.6), hf.p(b,-.07,d), hf.p(a,-.07,d)], hf.n); box('alum', hf, a + .4, a + .55, -.02, .1, c + 3.0, c + 3.6)
# main roof with thickness and overhangs
ov, oh = 1.2, 1.3; k = (RIDGE - EAVE) / half
for sgn in (-1, 1):
    ex = XM + sgn * (half + ov); ez = EAVE - k * ov; y0, y1 = Y0 - oh, Y1 + .8; t = .38
    up = (sgn * k, 0, 1)
    quad('roofing', [(ex, y0, ez + t), (ex, y1, ez + t), (XM, y1, RIDGE + t), (XM, y0, RIDGE + t)], up)
    quad('white_old', [(ex, y0, ez), (ex, y1, ez), (XM, y1, RIDGE), (XM, y0, RIDGE)], (-sgn * k, 0, -1))
    for y, ny in ((y0, -1), (y1, 1)):
        quad('trim_dark', [(ex, y, ez - .55), (ex, y, ez + t), (XM, y, RIDGE + t), (XM, y, RIDGE - .55)], (0, ny, 0))
        quad('trim_dark', [(ex, y - ny*.2, ez - .55), (ex, y - ny*.2, ez + t), (XM, y - ny*.2, RIDGE + t), (XM, y - ny*.2, RIDGE - .55)], (0, -ny, 0))
        quad('trim_dark', [(ex, y, ez - .55), (XM, y, RIDGE - .55), (XM, y - ny*.2, RIDGE - .55), (ex, y - ny*.2, ez - .55)], (0, 0, -1))
    quad('trim_dark', [(ex, y0, ez - .1), (ex, y1, ez - .1), (ex, y1, ez + t), (ex, y0, ez + t)], (sgn, 0, 0))
    gx_ = ex + sgn * .02; tube('white', (gx_ + sgn*.18, y0, ez + .08), (gx_ + sgn*.18, y1, ez + .02), .2, seg=10)
    tube('white', (X0 - .25 if sgn < 0 else X1 + .25, Y1 - .6, .3), (X0 - .25 if sgn < 0 else X1 + .25, Y1 - .6, ez), .13, seg=8)
box('roofing', WORLD, XM - .3, XM + .3, Y0 - oh, Y1 + .8, RIDGE + t - .1, RIDGE + t + .12)
# chimney on the left slope
cx, cy = X0 + 6.2, Y0 + 12.5; box('brick', WORLD, cx - .9, cx + .9, cy - .9, cy + .9, 19.5, 29.2); box('coping', WORLD, cx - 1.1, cx + 1.1, cy - 1.1, cy + 1.1, 29.2, 29.5)
tube('terracotta', (cx, cy, 29.5), (cx, cy, 30.7), .42, .36)
# TV aerial, visible in the 1980s photo's era
rail('alum', (cx + .9, cy, 27), (cx + .9, cy, 35), .05); rail('alum', (cx - 1.6, cy, 34.4), (cx + 3.4, cy, 34.4), .035)
for i in range(6): rail('alum', (cx - 1.4 + i*.9, cy - 1.7 + i*.12, 34.4), (cx - 1.4 + i*.9, cy + 1.7 - i*.12, 34.4), .022)
# porch across the whole front: deck, lattice, four posts, sloped roof with white gutter
PY = Y0 - 5.2; px0, px1 = X0, X1
box('deck', WORLD, px0, px1, PY, Y0, HF - .35, HF); box('trim_dark', WORLD, px0, px1, PY + .1, PY + .2, HF - .9, HF - .35)
for x in np.arange(px0, px1, .5): box('trim_dark', WORLD, x, x + .14, PY + .25, PY + .32, .05, HF - .4)
posts = [px0 + .4, px0 + 8.1, px0 + 14.6, px1 - .4]
for x in posts:
    box('white_old', WORLD, x - .33, x + .33, PY + .25, PY + .91, HF, 10.4); box('white_old', WORLD, x - .5, x + .5, PY + .08, PY + 1.08, HF, HF + .5); box('white_old', WORLD, x - .5, x + .5, PY + .08, PY + 1.08, 9.9, 10.4)
box('trim_dark', WORLD, px0 - .2, px1 + .2, PY + .2, PY + .95, 10.4, 11.0)
for x in (px0 - .1, px1 - .55): box('trim_dark', WORLD, x, x + .65, PY + .95, Y0, 10.4, 11.0)
zf, zb, yo, x0, x1 = 11.0, 13.4, PY - .7, px0 - .5, px1 + .5; t = .32
quad('roofing', [(x0, yo, zf + t), (x1, yo, zf + t), (x1, Y0, zb + t), (x0, Y0, zb + t)], (0, 0, 1)); quad('white_old', [(x0, yo, zf), (x1, yo, zf), (x1, Y0, zf), (x0, Y0, zf)], (0, 0, -1))
for x, s in ((x0, -1), (x1, 1)): quad('trim_dark', [(x, yo, zf), (x, Y0, zf), (x, Y0, zb + t), (x, yo, zf + t)], (s, 0, 0))
box('white', WORLD, x0, x1, yo - .38, yo, zf - .05, zf + .36); tube('white', (x0 + .3, PY + .3, .3), (x0 + .3, yo - .1, zf), .13, seg=8)
# railings between posts, open at the steps on the right
def balus(xa, xb, y):
    box('white_old', WORLD, xa, xb, y - .1, y + .1, HF + 2.7, HF + 2.9); box('white_old', WORLD, xa, xb, y - .08, y + .08, HF + .35, HF + .5)
    for x in np.arange(xa + .25, xb, .42): box('white_old', WORLD, x - .06, x + .06, y - .06, y + .06, HF + .5, HF + 2.7)
balus(posts[0] + .33, posts[1] - .33, PY + .58); balus(posts[1] + .33, posts[2] - .33, PY + .58)
for x in (px0 + .5, px1 - .5):
    box('white_old', WORLD, x - .1, x + .1, PY + .9, Y0, HF + 2.7, HF + 2.9); box('white_old', WORLD, x - .08, x + .08, PY + .9, Y0, HF + .35, HF + .5)
    for y in np.arange(PY + 1.2, Y0, .42): box('white_old', WORLD, x - .06, x + .06, y - .06, y + .06, HF + .5, HF + 2.7)
for i in range(4): box('concrete', WORLD, posts[2] + .6, posts[3] - .6, PY - .95 * (i + 1), PY - .95 * i, 0, HF - .55 * (i + 1) + .1)
for x in (posts[2] + .5, posts[3] - .5): rail('bronze', (x, PY, HF + 2.7), (x, PY - 3.8, 2.9)); rail('bronze', (x, PY - 3.8, 0), (x, PY - 3.8, 2.9))
box('sign', hf, 13.4, 14.4, .02, .08, 7.6, 8.1)
# rear extension + garage (city outlines)
for kind, poly in loc['3127900']:
    if kind == 'RoofSurface' and poly[0][2] < 20:
        prism(poly, 0, 14.6, 'shingle', 'ctx_roof'); prism(inset(poly, 1.05), 14.6, 15.1, 'trim_dark', 'roofing')
for kind, poly in loc['3357950']:
    if kind == 'RoofSurface': prism(poly, -.5, 9.4, 'ctx_wall', 'ctx_roof'); prism(inset(poly, 1.04), 9.4, 9.9, 'white_old', 'ctx_roof')
# white picket fence along the front, gate at the path
def picket(xa, xb, y):
    for z in (.9, 2.4): box('white', WORLD, xa, xb, y + .08, y + .2, z, z + .28)
    for x in np.arange(xa, xb, .47):
        box('white', WORLD, x, x + .29, y, y + .08, .15, 3.0)
        quad('white', [(x, y, 3.0), (x + .29, y, 3.0), (x + .145, y, 3.3)], (0, -1, 0)); quad('white', [(x, y + .08, 3.0), (x + .29, y + .08, 3.0), (x + .145, y + .08, 3.3)], (0, 1, 0))
    for x in np.arange(xa, xb + .1, (xb - xa) / max(1, round((xb - xa) / 7))): box('white', WORLD, x - .2, x + .2, y - .07, y + .4, 0, 3.4)
picket(23.5, posts[2] - .2, .9)

# ================================================================ STREET + NEIGHBOURS
GROUP = 'site'
CURB = -12.5; FARC = CURB - 28
def slab(mt, x0, x1, y0, y1, z): quad(mt, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1))
slab('asphalt', -900, 700, FARC, CURB, -.5); slab('concrete', -900, 700, CURB + .5, 0, 0); box('concrete', WORLD, -900, 700, CURB, CURB + .5, -.6, .02)
box('concrete', WORLD, -900, 700, FARC - .5, FARC, -.6, .02); slab('concrete', -900, 700, FARC - 12, FARC - .5, 0); slab('grass', -900, 700, -900, FARC - 12, -.05)
slab('grass', -900, 700, 0, 900, -.06)
for x in np.arange(-300, 200, 5.): box('ac_dark', WORLD, x, x + .05, CURB + .5, 0, -.05, .006)
box('ac_dark', WORLD, -300, 200, -6.2, -6.15, -.05, .006)
for x in np.arange(-300, 200, 18.): box('ac_dark', WORLD, x, x + .06, CURB - .01, CURB + .5, -.45, .026)
slab('concrete', .2, 27.5, 0, 64, .01); slab('concrete', posts[2] + .4, posts[3] - .4, 0, PY - 3.8, .03)
slab('asphalt', 1, 26, 24, 64, .03); slab('asphalt', 53, 160, 1, 99, .0)
# side yard: dark solid gate by the building, then chain link (photo)
box('trim_dark', WORLD, .6, 8.6, .3, .45, .2, 6.0)
for x in np.arange(.6, 8.6, .5): box('black', WORLD, x, x + .05, .27, .3, .2, 6.0)
def chain(a, b, h=5.6):
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); k = max(1, round(L / 8)); u = (b - a) / L
    quad('link', [(*a, .1), (*b, .1), (*b, h), (*a, h)]); rail('galv', (*a, h), (*b, h), .075); rail('galv', (*a, .15), (*b, .15), .03)
    for i in range(k + 1): q = a + u * L * i / k; tube('galv', (*q, 0), (*q, h + .12), .11, seg=10); tube('galv', (*q, h + .12), (*q, h + .22), .14, .04, seg=10)
chain((8.8, .4), (23.2, .4)); chain((23.4, .6), (23.4, 58)); chain((53, .6), (53, 98)); chain((53, .5), (160, .5))
# cobra-head street light, positioned from the photo
LX, LY = 37.2, CURB + 1.2
tube('galv', (LX, LY, 0), (LX, LY, 1.6), .55, .42, 16); tube('galv', (LX, LY, 1.6), (LX, LY, 26), .34, .22, 16)
P = [(LX, LY + (-.2 - 8.0 * s), 25.3 + 2.5 * math.sin(s * 1.5)) for s in np.linspace(0, 1, 12)]
for a, b in zip(P, P[1:]): tube('galv', a, b, .13, seg=10)
hx, hy, hz = P[-1]
tube('alum', (hx, hy + .6, hz - .1), (hx, hy - .5, hz + .02), .16, .42, 14); tube('alum', (hx, hy - .5, hz + .02), (hx, hy - 1.9, hz), .42, .36, 14); tube('alum', (hx, hy - 1.9, hz), (hx, hy - 2.3, hz - .05), .36, .1, 14)
for i in range(5): r0, r1 = .36 * math.cos(i * .3), .36 * math.cos((i + 1) * .3); tube('lamp_glass', (hx, hy - 1.1, hz - .25 - i * .1), (hx, hy - 1.1, hz - .35 - i * .1), r0, r1, 14)
for z, m_ in ((7.0, 'sign'),):
    box(m_, WORLD, LX - .06, LX - .02, LY - 1.0, LY + .5, z, z + 2.0)
    box(m_, WORLD, LX - .8, LX + .7, LY - .5, LY - .44, z, z + 2.0); box('sign_red', WORLD, LX - .7, LX + .6, LY - .52, LY - .5, z + 1.45, z + 1.85)
    for i in range(4): box('black', WORLD, LX - .6, LX + .5 - .2 * (i % 2), LY - .52, LY - .5, z + .25 + i * .27, z + .35 + i * .27)
# hydrant
hxx, hyy = 14.5, CURB + 1.6
tube('black', (hxx, hyy, 0), (hxx, hyy, .3), .42, seg=16); tube('black', (hxx, hyy, .3), (hxx, hyy, 1.9), .27, seg=16); tube('alum', (hxx, hyy, 1.9), (hxx, hyy, 2.4), .33, .1, 16); tube('alum', (hxx - .5, hyy, 1.45), (hxx + .5, hyy, 1.45), .15); tube('alum', (hxx, hyy - .5, 1.3), (hxx, hyy, 1.3), .2)

# 154 Lawrence: limestone neighbour (simplified context)
GROUP = 'ctx'
for kind, poly in loc['3127902']:
    if kind == 'RoofSurface':
        z = poly[0][2]; prism(poly, 0, z, 'limestone', 'ctx_roof')
        if z > 50: prism(inset(poly, 1.02), z - 6.2, z - 4.4, 'limestone', 'ctx_roof'); prism(inset(poly, 1.045), z - 1.2, z, 'limestone', 'ctx_roof'); prism(inset(poly, 1.02), 14, 15.2, 'limestone', 'ctx_roof')
for kind, poly in loc['3127902']:
    if kind == 'RoofSurface' and poly[0][2] > 50:
        xs = [p[0] for p in poly]; ys = [p[1] for p in poly]; F = Frame((max(xs), min(ys), 0), (-1, 0, 0), (0, -1, 0)); L = max(xs) - min(xs)
        for i in range(6):
            u = L * (i + .5) / 6
            for z0, z1 in ((3, 11), (18, 27), (32, 42)):
                box('room', F, u - 1.8, u + 1.8, -.2, .06, z0, z1); box('limestone', F, u - 2.3, u + 2.3, 0, .5, z0 - .6, z0); box('white_old', F, u - 1.8, u + 1.8, .05, .12, (z0+z1)/2 - .1, (z0+z1)/2 + .1)
            box('limestone', F, u + L/12 - .7, u + L/12 + .7, 0, .7, 15, 47)
O = (991354.1, 168867.3); q_ = math.hypot(125.0, 79.4); dx_, dy_ = 125.0 / q_, 79.4 / q_
def tolocal(p): X, Y = p[0] - O[0], p[1] - O[1]; return (-X * dx_ - Y * dy_, X * dy_ - Y * dx_, p[2] - 45)
skip = {'3127901', '3127900', '3127902', '3357950'}
for b, sf in json.load(open(os.path.join(HERE, 'data/lod2_big.json'))).items():
    if b in skip: continue
    S = [(k_, [tolocal(p) for p in poly]) for k_, poly in sf]; c = np.mean([p for _, poly in S for p in poly], 0)
    if c[1] < -44 and abs(c[0]) < 330: continue          # across the street: behind the cameras
    mt = 'ctx%d' % random.choice((0, 0, 1, 1, 2, 3))
    for k_, poly in S:
        if k_ != 'GroundSurface': quad(mt if k_ == 'WallSurface' else 'ctx_roof', poly[:-1])

# parked 1980s cars
GROUP = 'cars'
def car(x, y, mt, L=16.4, W_=5.9, flip=1, wagon=False):
    B = [(0, 1.0), (0, 2.55), (.35, 2.95), (4.6, 3.2), (6.4, 4.65), (10.2 if not wagon else 14.4, 4.68), (12.1 if not wagon else 15.6, 3.25), (15.9, 3.1), (16.4, 2.6), (16.4, 1.0)]
    B = [(a / 16.4 * L, z) for a, z in B]; g0, g1 = 3, 6
    def pt(a, s, z, belt=3.2):
        w = W_ / 2 - .06 - max(0, z - belt) * .30 - (.12 if a < .5 or a > L - .6 else 0); return (x + flip * (a - L/2), y + s * w, z - .5)
    for i in range(len(B)):
        a, b = B[i], B[(i + 1) % len(B)]; gls = i in (3, 5); d = (flip * (b[1] - a[1]), 0, -(b[0] - a[0])); d = (-d[0], 0, -d[2])
        quad('black' if gls else mt, [pt(a[0], -1, a[1]), pt(a[0], 1, a[1]), pt(b[0], 1, b[1]), pt(b[0], -1, b[1])], d)
    for s in (-1, 1):
        n = (0, s, 0); low_ = [B[0], B[1], B[2], B[3], B[6], B[7], B[8], B[9]]
        quad(mt, [pt(a, s, z) for a, z in low_], n); quad(mt, [pt(a, s, z) for a, z in B[3:7]], n)
        (a0, z0), (a1, z1), (a2, z2), (a3, z3) = B[3:7]
        def ins(a, z): p = pt(a, s, z); return (p[0], p[1] + s * .025, p[2])
        mid = (a1 + a2) / 2 + .2
        quad('black', [ins(a0 + 1.0, 3.32), ins(mid - .12, 3.32), ins(mid - .12, 4.5), ins(a1 + .22, 4.5)], n); quad('black', [ins(mid + .12, 3.32), ins(a3 - .8, 3.32), ins(a2 - .15, 4.5), ins(mid + .12, 4.5)], n)
        F = Frame((x - flip * L/2, y + s * (W_/2 - .06), -.5), (flip, 0, 0), (0, s, 0))
        box('black', F, .3, L - .3, 0, .06, 1.95, 2.15); box('alum', F, .3, L - .3, 0, .07, 2.12, 2.16)
        for q in (mid - .02, a0 + 1.0): box('black', F, q, q + .04, -.02, .012, 1.3, 3.2)
        for q in (mid + .4, a3 - 1.2): box('alum', F, q - .9, q - .4, 0, .1, 2.75, 2.87)
        for wx in (3.1 / 16.4 * L, 13.0 / 16.4 * L):
            c = F.p(wx, 0, 1.05); tube('black', F.p(wx, -.7, 1.05), F.p(wx, .015, 1.05), 1.3, seg=28); tube('tyre', F.p(wx, -.7, 1.02), F.p(wx, .05, 1.02), 1.04, seg=28); tube('alum', F.p(wx, .04, 1.02), F.p(wx, .09, 1.02), .62, .5, seg=20); tube('black', F.p(wx, .09, 1.02), F.p(wx, .1, 1.02), .16, seg=12)
    for e, mt2 in ((-.28, 'sign'), (L + .02, 'lens_red')):
        F = Frame((x + flip * (e - L/2), y, -.5), (0, 1, 0), (flip, 0, 0)); box('alum', F, -W_/2, W_/2, 0, .26, 1.35, 1.85)
        w0, w1 = (.2, .3) if e < 0 else (-.05, .02)
        for s in (-1, 1): box(mt2, F, s * 2.0 - .6, s * 2.0 + .6, w0, w1, 2.05, 2.5)
        box('sign', F, -.5, .5, w0, w1 - .02, 2.05, 2.45)
car(-24, CURB - 4.1, 'car_silver'); car(-49, CURB - 4.0, 'car_blue'); car(-116, CURB - 4.1, 'car_cream', 17.2, 6.1, -1, True)

# plants
GROUP = 'plants'
def leaves(c, r, n, size, mt, shell=.55):
    for _ in range(n):
        d = rng.normal(size=3); d /= np.linalg.norm(d); q = np.array(c) + d * np.array(r) * (shell + (1 - shell) * rng.random()) * (.88 + .2 * math.sin(d[0] * 7) * math.cos(d[1] * 6))
        a = rng.normal(size=3); a /= np.linalg.norm(a); b = np.cross(a, d); b /= np.linalg.norm(b) + 1e-6; s = size * (.6 + .8 * rng.random())
        quad(mt, [q - a * s, q + b * s * .55, q + a * s, q - b * s * .55])
def tree(x, y, h, r, n):
    tube('bark', (x, y, 0), (x + .3, y, h * .45), .6, .4); top = np.array((x + .3, y, h * .45))
    for i in range(9):
        t = i * 2.4; e = top + np.array((math.cos(t) * r * .6, math.sin(t) * r * .6, h * (.12 + .035 * i))); tube('bark', top - (0, 0, h * .1 * (i % 3) / 3), e, .22, .06, 8)
        leaves(e, (r * .52, r * .52, r * .42), n // 9, .34, 'leaf' if i % 2 else 'leaf2', .3)
    leaves((x, y, h * .72), (r * .85, r * .85, h * .28), n // 2, .34, 'leaf', .5)
tree(59, 47, 30, 10, 12000); tree(56, 74, 36, 12, 12000); tree(15, 92, 30, 10, 8000)
leaves((27.4, 6.4, 2.6), (1.5, 1.5, 2.8), 5200, .13, 'leaf', .82)                       # clipped evergreen by the porch corner (photo)
for x in np.arange(29.5, posts[2] - 1, 2.1): leaves((x, PY - 1.5, 1.1), (1.4, .95, 1.2), 1300, .12, 'leaf2' if int(x) % 2 else 'leaf', .75)
for x in np.arange(posts[3] + .5, 60, 2.0): leaves((x, 1.6, 1.5), (1.3, 1.0, 1.7), 1500, .12, 'leaf', .8)
for s in np.concatenate([np.arange(3, ENT[0] - 4, 2.6), np.arange(ENT[1] + 4, W - 2, 2.6)]): leaves(front.p(s, 1.5, 1.0), (1.2, .85, .95), 520, .13, 'leaf' if random.random() < .6 else 'leaf2', .7)
for i in range(3): leaves((posts[0] + 2.2 + i * 6.8, PY + .5, 8.4), (.62, .62, .55), 420, .11, 'leaf2', .5); rail('black', (posts[0] + 2.2 + i * 6.8, PY + .5, 8.6), (posts[0] + 2.2 + i * 6.8, PY + .5, 10.4), .015)   # hanging baskets (photo)

# ---------------------------------------------------------------- to Blender objects
for (g, mt), (v, f, u) in G.items():
    me = bpy.data.meshes.new(f'{g}_{mt}'); me.from_pydata([(a * FT, b * FT, c * FT) for a, b, c in v], [], f); uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.array(u, dtype=np.float32).ravel()); me.materials.append(MATS[mt]); me.update()
    ob = bpy.data.objects.new(me.name, me); sc.collection.objects.link(ob); ob['group'] = g
print('faces', sum(len(x[1]) for x in G.values()), {g: sum(len(x[1]) for k, x in G.items() if k[0] == g) for g in {k[0] for k in G}})
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'lawrence.blend'))
