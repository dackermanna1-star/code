#!/usr/bin/env python3
"""Compose 3D leaf sprays out of photographed single leaves and path-trace them (Cycles) into
albedo / normal / occlusion cards.  Usage:  python bake_leaves.py <raw_dir> <out_dir>

Atlas layout (4 x 4 cells): row 0 oak, row 1 hornbeam, row 2 alder/hazel, row 3 sparse sprays.
"""
import sys, os, math, random
import numpy as np
from PIL import Image
from scipy import ndimage
import bpy, OpenEXR

RAW, OUT = map(os.path.abspath, sys.argv[1:3])
CELL = 512
SPP = 48
TMP = os.path.join(OUT, '_tmp'); os.makedirs(TMP, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = SPP
    s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 48
    s.cycles.max_bounces = 2
    s.render.resolution_x = s.render.resolution_y = CELL; s.render.film_transparent = True
    vl = s.view_layers[0]
    vl.use_pass_diffuse_color = True; vl.use_pass_normal = True; vl.use_pass_ambient_occlusion = True
    vl.use_pass_z = True
    w = bpy.data.worlds.new('w'); s.world = w
    w.light_settings.distance = 0.5
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0
    co = bpy.data.objects.new('c', cam); co.location = (0, 0.5, 4); s.collection.objects.link(co); s.camera = co
    return s


def leaf_boxes(name):
    p = f'{RAW}/leaf/{name}/{name}_2K-JPG_'
    a = np.asarray(Image.open(p + 'Opacity.jpg').convert('L')) > 128
    lab, n = ndimage.label(ndimage.binary_closing(a, iterations=3))
    out = []
    for sl in ndimage.find_objects(lab):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if h * w > 60000:
            out.append((sl[1].start / 2048, 1 - sl[0].stop / 2048, sl[1].stop / 2048, 1 - sl[0].start / 2048, w / h))
    return p, out


def material(name, p):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); mix = nt.nodes.new('ShaderNodeMixShader')
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    def img(f, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p + f)
        n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    c = img('Color.jpg', False); o = img('Opacity.jpg', True); nn = img('NormalGL.jpg', True)
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 1.0
    nt.links.new(nn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(c.outputs['Color'], dif.inputs['Color']); nt.links.new(nm.outputs['Normal'], dif.inputs['Normal'])
    nt.links.new(o.outputs['Color'], mix.inputs[0]); nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(dif.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
    return m


def bark_material():
    m = bpy.data.materials.new('bark'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse')
    d.inputs['Color'].default_value = (0.11, 0.085, 0.06, 1); nt.links.new(d.outputs[0], out.inputs[0])
    return m


class Builder:
    def __init__(s): s.v, s.f, s.uv, s.mi = [], [], [], []

    def leaf(s, base, d, n, length, box, rng):
        """curved leaf blade: base point, direction, face normal"""
        d = d / np.linalg.norm(d); side = np.cross(d, n); side /= np.linalg.norm(side); n = np.cross(side, d)
        w = length * box[4]; NX, NY = 4, 6; i0 = len(s.v)
        curl = rng.uniform(.1, .55); fold = rng.uniform(.05, .35); tw = rng.uniform(-.3, .3)
        for j in range(NY + 1):
            t = j / NY
            for i in range(NX + 1):
                u = i / NX - .5
                off = -curl * length * t * t * .5 + fold * w * abs(u) + tw * w * u * t
                s.v.append(base + d * length * t * (1 - .1 * curl * t) + side * w * u + n * off)
        for j in range(NY):
            for i in range(NX):
                a = i0 + j * (NX + 1) + i
                s.f.append((a, a + 1, a + NX + 2, a + NX + 1)); s.mi.append(0)
                for (ii, jj) in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                    s.uv.append((box[0] + (box[2] - box[0]) * ii / NX, box[1] + (box[3] - box[1]) * jj / NY))

    def tube(s, pts, r0, r1):
        K = 5; i0 = len(s.v)
        for k, p in enumerate(pts):
            t = pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]; t = t / np.linalg.norm(t)
            a = np.cross(t, [0, 0, 1.0]); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a)
            r = r0 + (r1 - r0) * k / (len(pts) - 1)
            for q in range(K):
                an = 2 * math.pi * q / K; s.v.append(p + (a * math.cos(an) + b * math.sin(an)) * r)
        for k in range(len(pts) - 1):
            for q in range(K):
                a, b = i0 + k * K + q, i0 + k * K + (q + 1) % K
                s.f.append((a, b, b + K, a + K)); s.mi.append(1); s.uv += [(0, 0)] * 4


def spray(boxes, seed, n_side, leaf_len, spread, density, width):
    """a flattened spray growing from (0,0) towards +Y inside the unit cell"""
    rng = random.Random(seed); B = Builder(); V = np.array
    def path(p, d, L, n, droop):
        pts = [p]; d = d / np.linalg.norm(d)
        for _ in range(n):
            d = d + V([rng.uniform(-.16, .16), rng.uniform(-.06, .1), rng.uniform(-.12, .12) - droop]); d /= np.linalg.norm(d)
            pts.append(pts[-1] + d * L / n)
        return pts
    def foliate(pts, step, size, start=.15):
        seg = np.linalg.norm(np.diff(np.array(pts), axis=0), axis=1); L = seg.sum(); s_ = L * start; k = rng.randint(0, 1)
        while s_ <= L:
            acc = 0
            for i, sl in enumerate(seg):
                if acc + sl >= s_ - 1e-6: break
                acc += sl
            t = (s_ - acc) / sl; p = pts[i] * (1 - t) + pts[i + 1] * t; d = pts[i + 1] - pts[i]; d /= np.linalg.norm(d)
            sd = 1 if k % 2 else -1; an = rng.uniform(.55, 1.15) * sd * (1 - .75 * (s_ / L) ** 6)
            c, sn = math.cos(an), math.sin(an)
            ld = V([d[0] * c + d[1] * sn, -d[0] * sn + d[1] * c, d[2] + rng.uniform(-.55, .45)])
            nrm = V([rng.gauss(0, .5), rng.gauss(0, .5), 1.0])
            if rng.random() < density:
                B.leaf(p + V([0, 0, rng.uniform(-.01, .02)]), ld, nrm, size * rng.uniform(.7, 1.12), rng.choice(boxes), rng)
            s_ += step * rng.uniform(.7, 1.3); k += 1
    main = path(V([0, .0, 0]), V([rng.uniform(-.15, .15), 1, 0]), .84, 9, .005)
    B.tube(main, .008, .002)
    foliate(main, leaf_len * .42, leaf_len, .3)
    for k in range(n_side):
        t = .10 + .78 * (k + rng.uniform(.2, .8)) / n_side; i = min(int(t * 9), 8)
        p = main[i] * (1 - (t * 9 - i)) + main[i + 1] * (t * 9 - i); sd = 1 if k % 2 else -1
        an = sd * rng.uniform(.6, 1.05) * spread
        L = width * (1 - .62 * t) * rng.uniform(.75, 1.1)
        tw = path(p, V([math.sin(an), math.cos(an), rng.uniform(-.35, .35)]), L, 5, .01)
        B.tube(tw, .0045, .0012); foliate(tw, leaf_len * .42, leaf_len)
        for q in range(2):
            if L > .22:
                ii = 1 + q * 2; s2 = -sd if q else sd
                tw2 = path(tw[ii], V([math.sin(an + s2 * .8), math.cos(an + s2 * .8), rng.uniform(-.5, .5)]), L * .5, 4, .01)
                B.tube(tw2, .003, .001); foliate(tw2, leaf_len * .45, leaf_len * .92)
    # keep everything inside the cell
    P = np.array(B.v); m = np.abs(P[:, 0]).max(); sx = min(1, .485 / m); top = P[:, 1].max(); sy = min(1.12, .985 / top)
    P[:, 0] *= sx; P[:, 1] = P[:, 1] * sy; P[:, 1] = np.maximum(P[:, 1], .004); B.v = P
    return B


def render(species, seed, **kw):
    s = reset(); p, boxes = leaf_boxes(species)
    B = spray(boxes, seed, **kw)
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in B.v], [], B.f)
    uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', np.array(B.uv, np.float32).ravel())
    me.materials.append(material('leaf', p)); me.materials.append(bark_material())
    me.polygons.foreach_set('material_index', B.mi); me.polygons.foreach_set('use_smooth', [True] * len(B.f)); me.update()
    s.collection.objects.link(bpy.data.objects.new('o', me))
    s.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    s.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; s.render.image_settings.color_depth = '32'; s.render.image_settings.use_exr_interleave = True
    f = os.path.join(TMP, 'r.exr'); s.render.filepath = f; bpy.ops.render.render(write_still=True)
    ch = OpenEXR.File(f, separate_channels=True).channels()
    g = lambda k: next(v.pixels for n, v in ch.items() if n.endswith(k)).astype(np.float32)
    a = g('Combined.A')
    alb = np.stack([g('Diffuse Color.' + c) for c in 'RGB'], -1) if any('Diffuse Color' in n for n in ch) else np.stack([g('DiffCol.' + c) for c in 'RGB'], -1)
    nn = [n for n in ch if '.Normal.' in n]
    nor = np.stack([ch[[n for n in nn if n.endswith(c)][0]].pixels for c in 'XYZ'], -1).astype(np.float32)
    aon = [n for n in ch if n.endswith('.R') and ('AO' in n or 'Ambient' in n)][0]
    ao = ch[aon].pixels.astype(np.float32)
    return a, alb, nor, ao


def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)


def dilate(img, a, it=24):
    """bleed colour outwards so mip-maps do not pick up a dark fringe"""
    m = a > .35; idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True)
    return img[idx[0], idx[1]]


SP = dict(oak=('LeafSet016', dict(leaf_len=.135)), beech=('LeafSet014', dict(leaf_len=.115)), alder=('LeafSet024', dict(leaf_len=.105)))
CELLS = []
for r, (sp, kw) in enumerate(SP.values()):
    for c in range(4):
        CELLS.append((r, c, sp, 100 * r + c * 7 + 3, dict(kw, n_side=[9, 11, 8, 10][c], spread=[1, 1.1, .85, 1][c], density=[.97, .97, .92, .85][c], width=[.5, .52, .44, .5][c])))
for c, (sp, kw) in enumerate([SP['oak'], SP['beech'], SP['alder'], SP['beech']]):
    CELLS.append((3, c, sp, 900 + c, dict(kw, n_side=6, spread=1.0, density=.55, width=.5)))

col = np.zeros((CELL * 4, CELL * 4, 4), np.float32); nrm = np.zeros((CELL * 4, CELL * 4, 3), np.float32)
for r, c, sp, seed, kw in CELLS:
    a, alb, nor, ao = render(sp, seed, **kw)

    nor /= np.maximum(np.linalg.norm(nor, axis=-1, keepdims=True), 1e-4)
    nor = np.where(nor[..., 2:3] < 0, nor * [1, 1, -1], nor)
    # normalise away the photo lighting: bring the species average to a natural leaf reflectance
    s_ = np.s_[r * CELL:(r + 1) * CELL, c * CELL:(c + 1) * CELL]
    alb = dilate(alb, a); nor = dilate(nor, a); ao = dilate(np.clip(ao, 0, 1), a)
    col[s_][..., :3] = srgb(alb); col[s_][..., 3] = a
    nrm[s_][..., 0] = nor[..., 0] * .5 + .5; nrm[s_][..., 1] = nor[..., 1] * .5 + .5; nrm[s_][..., 2] = ao
    print('cell', r, c, sp, 'coverage %.2f' % (a > .5).mean(), 'albedo', alb[a > .9].mean(0), 'ao', ao[a > .9].mean(), flush=True)
Image.fromarray((np.clip(col, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(f'{OUT}/leaves_c.png')
Image.fromarray((np.clip(nrm, 0, 1) * 255 + .5).astype(np.uint8), 'RGB').save(f'{OUT}/leaves_n.png')
