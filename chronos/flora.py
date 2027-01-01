"""Procedural plants as real geometry (no alpha cards). Each builder returns a mesh object with material slots."""
from lib import *
class Geo:                    # accumulates verts / quads / per-face material / uv
    def __init__(s): s.v, s.f, s.m, s.uv, s.n = [], [], [], [], 0
    def add(s, v, f, m=0, uv=None): s.v.append(np.asarray(v, np.float32).reshape(-1, 3)); s.f.append(np.asarray(f, np.int64).reshape(-1, 4) + s.n); s.m.append(np.full(len(s.f[-1]), m)); s.uv.append(np.zeros((len(s.v[-1]), 2), np.float32) if uv is None else np.asarray(uv, np.float32).reshape(-1, 2)); s.n += len(s.v[-1])
    def tube(s, P, R, k=8, m=0, uvs=(1, 1), flute=None):
        P = np.asarray(P, float); n = len(P); R = np.broadcast_to(R, (n,)).astype(float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; a = np.cross(T, [0.3, .9, .2]); a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9; b = np.cross(T, a); th = np.linspace(0, 2 * np.pi, k + 1); r = R[:, None] * (1 if flute is None else flute(P[:, 2][:, None], th[None])); V = P[:, None] + r[..., None] * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None])
        L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); uv = np.stack(np.meshgrid(L_ * uvs[1], th / 2 / np.pi * uvs[0], indexing='ij')[::-1], -1); i = (np.arange(n - 1)[:, None] * (k + 1) + np.arange(k)[None]).ravel(); s.add(V, np.stack([i, i + 1, i + k + 2, i + k + 1], 1), m, uv)
    def strips(s, C, W, m=0):   # many ribbons at once: C (q, n, 3) centre lines, W (q, n, 3) half-width vectors
        q, n = C.shape[:2]; V = np.stack([C - W, C + W], 2).reshape(-1, 3); i = (np.arange(q)[:, None] * 2 * n + np.arange(n - 1)[None] * 2).ravel(); s.add(V, np.stack([i, i + 1, i + 3, i + 2], 1), m, np.stack(np.broadcast_arrays(np.tile([0., 1.], q * n), np.repeat(np.tile(np.linspace(0, 1, n), q), 2)), 1))
    def obj(s, name, mats, smooth=True):
        o = mesh(name, np.concatenate(s.v), np.concatenate(s.f), None, smooth, np.concatenate(s.uv)); [o.data.materials.append(x) for x in mats]
        if len(o.data.polygons) == sum(map(len, s.m)): o.data.polygons.foreach_set('material_index', np.concatenate(s.m).astype(np.int32))
        return o
def leaf_mat(name, c1, c2, trans=.35, rough=.45, sway=.06, tip=None):
    m, g, b = new_mat(name); rnd = g('ShaderNodeObjectInfo').outputs['Random']; n = g.noise(g('ShaderNodeNewGeometry').outputs['Position'], 1.3, 3); f = g.m('ADD', g.m('MULTIPLY', rnd, .5), g.m('MULTIPLY', g.m('SUBTRACT', n, .25), 1.)); c = g.mix(g.m('MULTIPLY', f, 1., clamp=True), c1, c2)
    if tip: y = g('ShaderNodeSeparateXYZ', {0: g('ShaderNodeUVMap').outputs[0]}).outputs[1]; c = g.mix(g.ramp(y, [(.55, 0), (1., 1)]), c, tip)
    g.set(b, 'Base Color', c); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .4; t = g('ShaderNodeBsdfTranslucent', {'Color': g.mix(1., c, (1.25, 1.35, .55), 'MULTIPLY')}); g.set(next(x for x in g.n if x.type == 'OUTPUT_MATERIAL'), 'Surface', g('ShaderNodeMixShader', {0: trans, 1: b, 2: t}).outputs[0]); add_aov(m, 'sway', sway); return m
def bark_mat(name, tid, su=2., sv=.5, tint=(1, 1, 1), sat=1., val=1., moss=None, disp=.04, waterline=None):
    m, g, b = new_mat(name); uv = g('ShaderNodeMapping', {'Vector': g('ShaderNodeUVMap').outputs[0], 'Scale': (su, sv, 1)}).outputs[0]; c, r, h = [tex(g, tid, k, uv) for k in ('diff', 'rough', 'disp')]; c = g('ShaderNodeHueSaturation', {'Saturation': sat, 'Value': val, 'Color': c}).outputs[0]; c = g.mix(1., c, tint, 'MULTIPLY'); geo = g('ShaderNodeNewGeometry')
    z = g('ShaderNodeSeparateXYZ', {0: geo.outputs['Position']}).outputs[2]; n = g.noise(geo.outputs['Position'], 2.6, 5, .65)
    if moss: f = g.m('MULTIPLY', g.ramp(n, [(.48, 0), (.62, 1)]), g.ramp(g.m('MULTIPLY', z, .2), [(.1, .8), (1, .15)])); c = g.mix(f, c, moss)
    if waterline is not None: w = g.ramp(g.m('ADD', g.m('SUBTRACT', z, waterline), g.m('MULTIPLY', n, .18)), [(.16, .38), (.30, 1)]); c = g.mix(1., c, w, 'MULTIPLY')
    g.set(b, 'Base Color', c); g.set(b, 'Roughness', r); g.set(b, 'Normal', bump(g, h, .9, disp)); return m
def jit(r, n, s): return np.cumsum(r.normal(0, s, (n, 3)), 0)
def cypress(name, mats, seed, H=21., R=.42, leaves=5200, moss=150, crown=.42):
    """Taxodium distichum: fluted, flared buttress; tapering bole; flat-topped crown of feathery two-ranked sprays; Spanish moss (Tillandsia usneoides)."""
    r = np.random.default_rng(seed); g = Geo(); z = np.concatenate([[-1.2], np.linspace(-.8, 3.5, 26), np.linspace(4, H, 26)]); ben = np.stack([.25 * np.sin(z / H * 3 + seed), .2 * np.sin(z / H * 2.3 + 2 * seed), 0 * z], 1); rad = R * (1.02 - .78 * np.clip(z / H, 0, 1) ** .9) + R * 1.55 * np.exp(-np.maximum(z + .5, 0) / .95); k = int(r.integers(7, 11)); ph0 = r.uniform(0, 6)
    fl = lambda zz, th: 1 + np.exp(-np.maximum(zz, 0) / 1.5) * (.20 * np.sin(k * th + ph0 + .5 * np.sin(3 * th)) + .10 * np.sin((2 * k + 1) * th + 2)) + .02 * np.sin(9 * th + zz * 2); g.tube(np.c_[ben[:, 0], ben[:, 1], z], rad, 56, 0, (3, .35), fl); axis = lambda q: np.array([np.interp(q, z, ben[:, 0]), np.interp(q, z, ben[:, 1]), q])
    tips, hang = [], []
    for i in range(64):
        f = (i + r.uniform()) / 64; h = H * (crown + (1 - crown) * f ** .8); a = r.uniform(0, 2 * np.pi); ln = (1.2 + 3.6 * np.sin(np.clip((h / H - crown) / (1 - crown), 0, 1) * 2.5 + .35)) * r.uniform(.6, 1.15); n = 9; t = np.linspace(0, 1, n)[:, None]; d = np.array([np.cos(a), np.sin(a), r.uniform(-.05, .35)]); P = axis(h) + d * ln * t + np.array([0, 0, -.35 * ln * .3]) * t ** 2 + jit(r, n, .05) * t; rr = (.055 * ln / 3 + .012) * (1 - .85 * t[:, 0]); g.tube(P, rr, 6, 0, (1, 1)); hang += [P[j] for j in range(3, n)]
        for j in range(2, n):
            for q in range(2): a2 = a + r.choice([-1, 1]) * r.uniform(.5, 1.2); l2 = ln * .33 * r.uniform(.5, 1.2) * (1.15 - j / n * .5); t2 = np.linspace(0, 1, 5)[:, None]; Q = P[j] + np.array([np.cos(a2), np.sin(a2), r.uniform(-.25, .25)]) * l2 * t2 + np.array([0, 0, -.18 * l2]) * t2 ** 2 + jit(r, 5, .02) * t2; g.tube(Q, .010 * (1 - .7 * t2[:, 0]), 4, 0); tips.append((Q, a2)); hang.append(Q[-1])
    # feathery sprays: rachis with two ranks of needles
    nt = len(tips); idx = r.integers(0, nt, leaves); fr = r.uniform(.15, 1.05, leaves); O = np.array([tips[i][0][0] + (tips[i][0][-1] - tips[i][0][0]) * f for i, f in zip(idx, fr)]) + r.normal(0, .06, (leaves, 3)); az = np.array([tips[i][1] for i in idx]) + r.normal(0, .9, leaves); el = r.normal(-.25, .3, leaves); D = np.c_[np.cos(az) * np.cos(el), np.sin(az) * np.cos(el), np.sin(el)]; S = np.c_[-np.sin(az), np.cos(az), r.normal(0, .25, leaves)]; ln = r.uniform(.14, .26, leaves); m_ = 7
    for side in (-1, 1):
        u = (np.arange(m_) + .5) / m_; base = O[:, None] + D[:, None] * (ln[:, None] * u)[..., None]; w = .055 * np.sin(u * 2.6 + .35)[None, :, None] * (ln / .2)[:, None, None]; tip = base + (S[:, None] * side * .9 + D[:, None] * .45) * w; C = np.stack([base, tip], 2).reshape(-1, 2, 3); W = np.repeat((D[:, None] * np.ones((1, m_, 1))).reshape(-1, 3)[:, None], 2, 1) * np.array([.0085, .004])[None, :, None] * 1.5; g.strips(C, W, 1)
    hang = np.array(hang); pk = hang[r.integers(0, len(hang), moss)]
    for p in pk:
        q = int(r.integers(8, 20)); L_ = r.uniform(.25, 1.25) * r.uniform(.5, 1, q); n = 7; t = np.linspace(0, 1, n)[None, :, None]; off = r.normal(0, .07, (q, 1, 3)) * [1, 1, .2]; C = p + off + np.cumsum(r.normal(0, .014, (q, n, 3)), 1) - t * L_[:, None, None] * np.array([0, 0, 1.]) + r.normal(0, .05, (q, 1, 3)) * t * [1, 1, 0]; th = r.uniform(0, 6.3, q); W = np.stack([np.cos(th), np.sin(th), 0 * th], 1)[:, None] * (np.array([.006, .016, .020, .019, .015, .010, .003])[None, :, None]); g.strips(C, W, 2)
    return g.obj(name, mats)
def knee(name, mat, seed):
    r = np.random.default_rng(seed); g = Geo(); h = r.uniform(.3, .9); z = np.linspace(-.5, h, 14); rad = (.07 + .10 * np.exp(-np.maximum(z + .1, 0) * 3.2)) * np.sqrt(np.clip((h + .03 - z) / (h * .35), 0, 1)) + .004; g.tube(np.c_[.03 * np.sin(z * 4 + seed), .03 * np.cos(z * 3), z], rad, 14, 0, (.7, .5), lambda zz, th: 1 + .13 * np.sin(4 * th + seed) + .05 * np.sin(9 * th)); return g.obj(name, [mat])
def fan(g, r, base, d, size, petiole, droop, m=1, m_st=0, seg=40, dead=False):
    """costapalmate frond: curved costa, V-folded segments that split and droop at the tips"""
    d = d / np.linalg.norm(d); up = np.array([0, 0, 1.]); sd = np.cross(d, up); sd /= np.linalg.norm(sd) + 1e-6; nn = np.cross(sd, d); t = np.linspace(0, 1, 7)[:, None]; P = base + d * petiole * t + np.array([0, 0, -1]) * droop * petiole * .25 * t ** 2; g.tube(P, .012 * (1 - .45 * t[:, 0]), 5, m_st); hub = P[-1]; d2 = P[-1] - P[-2]; d2 /= np.linalg.norm(d2); nn = np.cross(sd, d2)
    th = np.linspace(-2.25, 2.25, seg) + r.normal(0, .02, seg); ln = size * (.62 + .38 * np.cos(th * .62)) * r.uniform(.93, 1.05, seg); n = 7; u = np.linspace(0, 1, n); dr = np.cos(th)[:, None] * d2 + np.sin(th)[:, None] * sd; costa = d2 * (np.cos(th)[:, None] * .22 * size); root = hub + np.maximum(costa * np.sign(np.cos(th)[:, None]), 0) * 0 + costa * .5; sag = (droop * .35 + .25) * size * (.4 + .6 * np.abs(np.sin(th)))[:, None, None] * (u ** 2.6)[None, :, None]; C = root[:, None] + dr[:, None] * (ln[:, None] * u)[..., None] - up * sag - nn * ((np.abs(np.sin(th)) * .10 * size)[:, None, None]) + up * (.10 * size * np.sin(u * 3.1)[None, :, None]); wd = (np.sin(np.clip(u * 1.25 + .06, 0, .999) * np.pi) .clip(0) ** .55 * np.array([1, 1, 1, .9, .62, .3, .03]) * .030 * size + .0012)[None, :, None]; tang = np.cross(dr, nn); tang /= np.linalg.norm(tang, axis=1, keepdims=True); fold = .55 * nn
    for s_ in (-1, 1): a = C; b = C + (tang[:, None] * s_ + fold) * wd; g.strips((a + b) / 2, (b - a) / 2, m)
def sabal(name, mats, seed, H=8.):
    """Sabal palmetto, the cabbage palm"""
    r = np.random.default_rng(seed); g = Geo(); z = np.linspace(-.4, H, 46); bx, by = .5 * np.sin(z / H * 1.5 + seed) * (z / H) ** 1.5, .4 * np.cos(z / H * 1.2 + seed) * (z / H) ** 1.5; g.tube(np.c_[bx, by, z], .165 + .05 * np.exp(-np.maximum(z, 0) * 2) + .03 * (z > H - 1.0) + .006 * np.sin(z * 31), 18, 0, (2, .5)); top = np.array([bx[-1], by[-1], H])
    for i in range(8, 46): h = z[i]; a = i * 2.4; 
    for i in range(34):
        f = i / 34; a = i * 2.39996 + r.normal(0, .15); el = np.radians(78 - 108 * f + r.normal(0, 7)); d = np.array([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)]); fan(g, r, top + d * .12, d, r.uniform(.85, 1.1), r.uniform(1.1, 1.5), .35 + f * 1.1, 1 if f < .86 else 2, 3, 40)
    return g.obj(name, mats)
def palmetto(name, mats, seed, n=11):
    """Serenoa repens, saw palmetto"""
    r = np.random.default_rng(seed); g = Geo()
    for i in range(n): a = i * 2.4 + r.normal(0, .2); el = np.radians(r.uniform(28, 78)); d = np.array([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)]); fan(g, r, r.normal(0, .05, 3) * [1, 1, 0], d, r.uniform(.42, .58), r.uniform(.55, 1.0), .25, 1 if r.uniform() > .07 else 2, 3, 26)
    return g.obj(name, mats)
def blades(name, mats, seed, n=46, h=(1.1, 2.3), w=.0062, spread=.16, lean=.28, seg=7, seed_heads=3, dead=.18):
    """tussock of arching V-section blades (Cladium jamaicense, sawgrass)"""
    r = np.random.default_rng(seed); g = Geo(); u = np.linspace(0, 1, seg); a = r.uniform(0, 2 * np.pi, n); L_ = r.uniform(*h, n); o = np.c_[r.normal(0, spread, (n, 2)), np.full(n, -.35)]; le = np.abs(r.normal(0, lean, n)) + .05; dirh = np.c_[np.cos(a), np.sin(a), 0 * a]; x = (le[:, None] * u + (le[:, None] * 1.9 + .1) * u ** 3) * L_[:, None] * .42; zz = (u - .28 * (le[:, None] * 1.6) * u ** 3) * (L_ + .35)[:, None]; C = o[:, None] + dirh[:, None] * x[..., None] + np.array([0, 0, 1.]) * zz[..., None]; wv = np.stack([-np.sin(a), np.cos(a), 0 * a], 1)[:, None] * (w * np.array([.8, 1, 1, .9, .7, .42, .05])[:seg])[None, :, None] * r.uniform(.7, 1.3, n)[:, None, None]; k = r.uniform(size=n) < dead
    for sel, mi in ((~k, 0), (k, 1)):
        if sel.any():
            for s_ in (-1, 1): c2 = C[sel] + wv[sel] * s_ + dirh[sel][:, None] * (-.0035); g.strips((C[sel] + c2) / 2, (c2 - C[sel]) / 2, mi)
    for i in range(seed_heads): hh = r.uniform(h[1] * .9, h[1] * 1.15); t = np.linspace(0, 1, 8)[:, None]; P = np.array([r.normal(0, spread), r.normal(0, spread), -.3]) + np.array([r.normal(0, .08), r.normal(0, .08), 1]) * hh * t; g.tube(P, .0035, 4, 1); q = 60; c = P[-1] - (P[-1] - P[-3]) * r.uniform(0, 1.2, (q, 1)) + r.normal(0, .028, (q, 3)); dd = r.normal(0, 1, (q, 3)); dd /= np.linalg.norm(dd, axis=1, keepdims=True); g.strips(np.stack([c, c + dd * .02], 1), np.repeat(np.cross(dd, [0, 0, 1])[:, None], 2, 1) * .004, 1)
    return g.obj(name, mats)
def lilypad(name, mat, seed):
    r = np.random.default_rng(seed); R = r.uniform(.10, .17); th = np.linspace(.14, 2 * np.pi - .14, 40); rr = np.array([.02, .3, .6, .85, 1.]) * R; T, Q = np.meshgrid(th, rr, indexing='ij'); z = .003 * np.sin(5 * T + seed) * (Q / R) ** 2 + .010 * np.clip(np.sin(T * 1.5 + seed), 0, 1) ** 6 * (Q / R) ** 6; g = Geo(); n, k = T.shape; i = (np.arange(n - 1)[:, None] * k + np.arange(k - 1)[None]).ravel(); g.add(np.stack([Q * np.cos(T), Q * np.sin(T), z], -1), np.stack([i, i + k, i + k + 1, i + 1], 1), 0, np.stack([Q / R * np.cos(T), Q / R * np.sin(T)], -1)); return g.obj(name, [mat])
def lilyflower(name, mats, seed):
    r = np.random.default_rng(seed); g = Geo()
    for ring, (n, el, L_) in enumerate(((8, .35, .062), (8, .75, .058), (7, 1.05, .048))):
        a = np.arange(n) * 2 * np.pi / n + ring * .4; u = np.linspace(0, 1, 6); e = el + u * .35; dr = np.c_[np.cos(a), np.sin(a), 0 * a]; C = dr[:, None] * (np.cumsum(np.cos(e)) / 6 * L_)[None, :, None] + np.array([0, 0, 1.]) * (np.cumsum(np.sin(e)) / 6 * L_)[None, :, None] + [0, 0, .01]; W = np.stack([-np.sin(a), np.cos(a), 0 * a], 1)[:, None] * (.011 * np.array([.4, .85, 1, .95, .6, .05]))[None, :, None]; g.strips(C, W, 0)
    q = 30; a = r.uniform(0, 6.3, q); C = np.stack([np.c_[.006 * np.cos(a), .006 * np.sin(a), 0 * a + .02], np.c_[.013 * np.cos(a), .013 * np.sin(a), 0 * a + .038]], 1); g.strips(C, np.repeat(np.c_[-np.sin(a), np.cos(a), 0 * a][:, None], 2, 1) * .0016, 1); return g.obj(name, mats)
def cooksonia(name, mats, seed, n=60, h=(.05, .12), spread=.07, forks=4, cap=True, rad=.0009, ang=.38):
    """Early Devonian tracheophyte clump: naked, isotomously forking axes ending in trumpet-shaped sporangia (Cooksonia paranensis / Dutoitia of the Baviaanskloof flora)"""
    r = np.random.default_rng(seed); g = Geo()
    def grow(p, d, L_, k, rr):
        t = np.linspace(0, 1, 4)[:, None]; q = p + d * L_ * t + jit(r, 4, L_ * .03) * t; g.tube(q, rr * (1 - .1 * t[:, 0]), 5, 0); e = q[-1]
        if k == 0 or r.uniform() < .08:
            if cap: dd = (q[-1] - q[-2]) / (np.linalg.norm(q[-1] - q[-2]) + 1e-9); s = rr * r.uniform(2., 3.1); g.tube(e + dd * np.array([0, .9, 1.8, 2.3, 2.45])[:, None] * s * .9, np.array([rr, s * .5, s, s * .98, s * .05]), 7, 1)
            return
        ax = np.cross(d, r.normal(0, 1, 3)); ax /= np.linalg.norm(ax) + 1e-9
        for s in (-1, 1): a = ang * r.uniform(.6, 1.2) * s; d2 = d * np.cos(a) + ax * np.sin(a) + np.array([0, 0, .18]); grow(e, d2 / np.linalg.norm(d2), L_ * r.uniform(.68, .92), k - 1, rr * .9)
    for i in range(n): H_ = r.uniform(*h); k = int(r.integers(max(1, forks - 2), forks + 1)); d = np.array([r.normal(0, .22), r.normal(0, .22), 1.]); grow(np.r_[r.normal(0, spread, 2), -.01], d / np.linalg.norm(d), H_ / (k + 1) * 1.25, k, rad * r.uniform(.8, 1.3))
    return g.obj(name, mats)
