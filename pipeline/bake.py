"""Global illumination in two layers: an even white overcast dome, and every lamp in the yard. usage: bake.py sky|lamp ground|wall|pts [spp] [threads]"""
import os, sys, time, pickle, numpy as np
import bpy, bl
from core import *
from layout import *
BLD = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/'
GS = float(os.environ.get('GSCALE', 1))


def placed(W):
    """World-space pieces of every parked car: (body v, n, i, g, tag) and snow."""
    for c in W['cars']:
        D = np.load(BLD + 'cars/%s.npz' % c['model']); M, p, k = c['M'], np.array(c['pos']), c['snow']
        yield c, D['v'] @ M.T + p, D['n'] @ M.T, D['i'], D['g'], D[f'sv{k}'] @ M.T + p, D[f'sn{k}'] @ M.T, D[f'si{k}']


def targets(W):
    """Ordered list of everything lit per vertex."""
    L = [(n, W['meshes'][n]['v'], W['meshes'][n]['n'], W['meshes'][n]['i']) for n in ('solid', 'glass', 'decal', 'net')]
    for i, s in enumerate(W['swings']): L.append(('swing%d' % i, s['mesh']['v'], s['mesh']['n'], s['mesh']['i']))
    for j, (c, v, n, i, g, sv, sn, si) in enumerate(placed(W)):
        L += [('car%d' % j, v, n, i), ('carsnow%d' % j, sv, sn, si)]
    return L


def twigs(R, M, p, sc):
    """Ribbon segments as crossed slivers, good enough to shade with."""
    a, b = R[:, :3] @ M.T * sc + p, R[:, 3:6] @ M.T * sc + p; d = b - a; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); u = np.cross(d, [.31, .2, .93]); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(d, u); ra, rb = R[:, 6:7] * sc * 1.15, R[:, 7:8] * sc * 1.15
    V = np.stack([a - u * ra, a + u * ra, b + u * rb, b - u * rb, a - w * ra, a + w * ra, b + w * rb, b - w * rb], 1).reshape(-1, 3); k = np.arange(len(R))[:, None] * 8; return V, np.concatenate([k + [0, 1, 2], k + [0, 2, 3], k + [4, 5, 6], k + [4, 6, 7]])


def scene(W, layer):
    sc = bl.reset(); m = bl.diffuse(); me = W['meshes']
    for n in ('solid', 'wall'): bl.mesh(n, me[n]['v'], me[n]['i'], me[n]['n'], m, bl.albedo(me[n]))
    d = me['net']; q = d['x'][d['i'][:, 0], 0] == 1; bl.mesh('needles', d['v'], d['i'][q], d['n'], bl.solidmat('needle', (.06, .09, .05)))
    for s in W['swings']: bl.mesh('swing', s['mesh']['v'], s['mesh']['i'], s['mesh']['n'], m, bl.albedo(s['mesh']))
    g = me['glass']
    if layer == 'sky': bl.mesh('glass', g['v'], g['i'], g['n'], bl.solidmat('gl', (.05, .06, .07)))
    else:
        lit = (g['x'][:, 2] < .40) & (g['x'][:, 3] < 2); lf = lit[g['i'][:, 0]]; bl.mesh('glass', g['v'], g['i'][~lf], g['n'], bl.solidmat('gl', (.05, .06, .07))); bl.mesh('glasslit', g['v'], g['i'][lf], g['n'], bl.solidmat('gw', (1, .62, .33), .55))
    cb, cs = bl.solidmat('carpaint', (.16, .15, .15)), bl.solidmat('carsnow', (.86, .88, .91))
    for c, v, n, i, gg, sv, sn, si in placed(W): bl.mesh('car', v, i, n, cb); bl.mesh('carsnow', sv, si, sn, cs)
    tw = bl.solidmat('twig', (.10, .085, .075)); tv, ti, k = [], [], 0
    for q in W['trees']:
        w, r = W['wood'][q['sp'] + str(q['var'])]; c, s = np.cos(q['yaw']), np.sin(q['yaw']); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]]); p = np.array([q['x'], q['y'], q['z']])
        if w is not None: bl.mesh('wood', w['v'] @ R.T * q['sc'] + p, w['i'], w['n'] @ R.T, tw)
        V, I = twigs(r, R, p, q['sc']); tv.append(V); ti.append(I + k); k += len(V)
    bl.mesh('twigs', np.concatenate(tv), np.concatenate(ti), None, tw)
    o = W['outer']; bl.mesh('outer', o['v'], o['i'], None, bl.solidmat('os', (.74, .76, .79)))
    fm = bl.solidmat('far', (.36, .35, .34)); F = Mesh('far')
    for x0, x1, y0, y1, nf, *_ in W['far']: F.box(WORLD, x0, x1, -y1, -y0, -1, nf * 2.8 + 2, sub=None)
    d = F.done(); bl.mesh('far', d['v'], d['i'], d['n'], fm)
    return sc


def ground(target):
    """4 cm mesh of the yard with a lightmap uv."""
    G = np.load(BLD + 'ground.npz'); st = 2 if target else 4; H = G['H'][::st, ::st]; h, w = H.shape; xs = GX0 + (np.arange(w) * st + .5) * PX; ys = GY0 + (np.arange(h) * st + .5) * PX; X, Y = np.meshgrid(xs, ys)
    import cv2; S = cv2.resize(G['splat'], (w, h), interpolation=cv2.INTER_AREA); al = .86 - .14 * S[..., 0] - .42 * S[..., 1]; al = np.where(S[..., 3] > .5, .14, al); al = np.clip(al, .1, .88)[..., None] * [.985, 1, 1.03]
    q = (np.arange(h - 1)[:, None] * w + np.arange(w - 1)).ravel(); I = np.concatenate([np.stack([q, q + 1, q + w + 1], 1), np.stack([q, q + w + 1, q + w], 1)])
    uv = np.stack([(X - GX0) / (GX1 - GX0), (Y - GY0) / (GY1 - GY0)], -1).reshape(-1, 2)
    return bl.mesh('ground', np.stack([X, Y, H], -1).reshape(-1, 3), I, None, bl.diffuse(), al.reshape(-1, 3), uv if target else None)


def image_bake(sc, o, w, h, margin=3):
    im = bpy.data.images.new('bk', w, h, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.zeros(w * h * 4, np.float32))
    for m in list(o.data.materials):
        m = m.copy(); o.data.materials[0] = m; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n; n.select = True
    sel(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=margin, use_clear=False, target='IMAGE_TEXTURES', save_mode='INTERNAL'); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)


def sel(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def probes(v, n, i):
    """One 4 mm triangle per vertex, pulled off edges and corners so nothing samples from inside its neighbour."""
    c = v[i].mean(1); A = np.zeros((len(v), 3)); k = np.zeros(len(v)); [np.add.at(A, i[:, j], c) for j in range(3)]; [np.add.at(k, i[:, j], 1) for j in range(3)]; A /= np.maximum(k, 1)[:, None]; A = np.where(k[:, None] > 0, A, v)
    d = A - v; L = np.linalg.norm(d, axis=1, keepdims=True); d *= np.minimum(.22, .07 / np.maximum(L, 1e-6)); n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); p = v + d + n * .006
    a = np.cross(n, np.where(np.abs(n[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]])); a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9); b = np.cross(n, a); r = .003
    T = np.stack([p + a * r, p - a * r * .5 + b * r * .87, p - a * r * .5 - b * r * .87], 1); return T.reshape(-1, 3), np.repeat(n, 3, 0)


def main():
    layer, tgt = sys.argv[1:3]; spp = int(sys.argv[3]) if len(sys.argv) > 3 else 16; th = int(sys.argv[4]) if len(sys.argv) > 4 else 1; t0 = time.time()
    W = pickle.load(open(BLD + 'world.pkl', 'rb')); sc = scene(W, layer); g = ground(tgt == 'ground'); c = sc.cycles
    c.samples = spp; c.max_bounces = c.diffuse_bounces = 4; c.use_adaptive_sampling = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 0; c.caustics_reflective = c.caustics_refractive = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = th; c.use_light_tree = True; c.seed = int(os.environ.get('SEED', 0))
    sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False
    if layer == 'sky': bl.world(sc, (1, 1, 1), 1)
    else:
        bl.world(sc, (0, 0, 0), 0)
        for k, L in enumerate(W['lights']):
            kind, p, d, pw, rgb = L[:5]
            l = bpy.data.lights.new('l', 'AREA' if kind == 'area' else 'POINT'); l.energy = pw; l.color = rgb; o = bpy.data.objects.new('l', l); o.location = p; sc.collection.objects.link(o)
            if kind == 'area':
                from mathutils import Vector; l.shape = 'RECTANGLE'; l.size, l.size_y = L[5:7]; o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
            else: l.shadow_soft_size = .07 if kind == 'street' else .05
    t1 = time.time()
    if tgt == 'ground': a = image_bake(sc, g, int(2048 * GS), int(1664 * GS), 0)
    if tgt == 'wall':
        d = W['meshes']['wall']; o = bl.mesh('wallT', d['v'] + d['n'] * .004, d['i'], d['n'], bl.diffuse(), bl.albedo(d), d['t2']); hide(o); a = image_bake(sc, o, int(2048 * GS), int(2048 * GS), 0)
    if tgt == 'pts':
        L = targets(W); P = [probes(v, n, i) for _, v, n, i in L]; v, n = np.concatenate([p[0] for p in P]), np.concatenate([p[1] for p in P]); o = bl.mesh('ptsT', v, np.arange(len(v)).reshape(-1, 3), n, bl.diffuse(), np.full((len(v), 3), .5)); hide(o)
        at = o.data.color_attributes.new('bk', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = at; sel(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); a = np.empty(len(v) * 4, np.float32); o.data.color_attributes['bk'].data.foreach_get('color', a); a = a.reshape(-1, 3, 4).mean(1)
    np.save(BLD + 'bk_%s_%s%s.npy' % (layer, tgt, os.environ.get('SUF', '')), a[..., :3].astype(np.float32) if layer == 'lamp' else a[..., 1].astype(np.float32)); print(layer, tgt, a.shape, 'max %.2f mean %.3f' % (a[..., :3].max(), a[..., :3].mean()), 'setup %.0f bake %.0f s' % (t1 - t0, time.time() - t1), flush=True)


def hide(o): o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_shadow = o.visible_transmission = False


if __name__ == '__main__': main()
