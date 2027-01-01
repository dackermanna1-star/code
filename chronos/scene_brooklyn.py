"""BROOKLYN, AD 4250 - SPECULATIVE but bounded by evidence.
Assumes warming was held near 2 C: IPCC AR6 commits 2-6 m of sea-level rise over ~2,000 years, so the water here stands +5 m and the shoreline has moved inland to the old foot of
Fulton Street. Real street-level geography: USGS/SRTM-derived terrain; bridge towers at their true position, bearing and size, kept as a 2,370-year-old stone monument (Roman masonry of that age still stands).
Everything new is extrapolated from things that already exist: mass timber, terracotta and lime slabs, deep shade balconies, planted terraces, photovoltaic roofs, oyster reefs and salt marsh as breakwaters."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flora import *
ZW = -1.9; SUN_AZ, SUN_EL = 113, 19; AX = math.radians(17); ax, nx = np.array([-math.sin(AX), math.cos(AX)]), np.array([math.cos(AX), math.sin(AX)]); TB = 170 * ax + 130 * nx; TM = TB + 486.3 * ax
def quay(y): return 21 + .42 * y + 3.2 * np.sin(y / 17.) * (y > 12)                 # Brooklyn quay line, right bank
def edge(x): return 6.3 + .5 * np.sin(x / 9.)                                        # promenade front
DM = None
def near(x, y):
    e = np.maximum(edge(x) - y, np.where(y > 4, (x - quay(y)) * .92, -99)); marsh = 1 - sst(0, 9 + 4 * fbm(x / 9, x * 0, 1, 2, seed=2), -e); z = np.where(e > 0, 0., -.42 - 2.9 * (1 - marsh) + .22 * fbm(x / 1.6, y / 1.6, 1, 4, seed=3) * marsh); return z, e
def H(x, y):
    global DM
    x, y = np.asarray(x, float), np.asarray(y, float)
    if DM is None:                                                                 # strip bridge ramps and piers out of the surface model (grey-scale opening, 90 m)
        DM = DEM('brooklyn', 329, (81, 301)); op = lambda a, f: f(np.stack([np.roll(np.roll(a, i, 0), j, 1) for i in range(-6, 7, 2) for j in range(-6, 7, 2)]), 0); DM.z = np.minimum(np.minimum(DM.z, op(op(DM.z, np.min), np.max)), 34)
    R = np.hypot(x, y); z, e = near(x, y); d = DM(x, y); far = np.where(d > 1.2, np.maximum(d - 7., .2), -6.) + 0 * x; w = sst(330, 420, R); bed = np.where(e > -14, z, -5.); return np.where(R < 330, bed, bed * (1 - w) + far * w)
# ------------------------------------------------------------------ box-built architecture
class Bx:
    def __init__(s): s.b = {}; s.q = {}; s.shrub = []; s.tree = []; s.people = []
    def box(s, m, c, h, rot=0.):                                                    # centres (n,3), half sizes, rotation about z
        c = np.atleast_2d(np.asarray(c, float)); n = len(c); s.b.setdefault(m, []).append((c, np.broadcast_to(np.asarray(h, float), (n, 3)), np.broadcast_to(np.asarray(rot, float), (n,))))
    def quad(s, m, Q, a=None): s.q.setdefault(m, []).append((np.asarray(Q, float), np.zeros(len(Q)) if a is None else np.asarray(a, float)))     # (n,4,3)
    def build(s, mats):
        c8 = np.array([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], float); f6 = np.array([[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
        for m in set(s.b) | set(s.q):
            V, F, A_, k = [], [], [], 0
            for c, h, r in s.b.get(m, []): p = c8[None] * h[:, None]; cs, sn = np.cos(r)[:, None], np.sin(r)[:, None]; p = np.stack([p[..., 0] * cs - p[..., 1] * sn, p[..., 0] * sn + p[..., 1] * cs, p[..., 2]], -1) + c[:, None]; V.append(p.reshape(-1, 3)); F.append((f6[None] + (np.arange(len(c)) * 8)[:, None, None]).reshape(-1, 4) + k); A_.append(np.zeros(len(c) * 8)); k += len(c) * 8
            for Q, a in s.q.get(m, []): V.append(Q.reshape(-1, 3)); F.append(np.arange(len(Q) * 4).reshape(-1, 4) + k); A_.append(np.repeat(a, 4)); k += len(Q) * 4
            link(mesh('arch_' + m, np.concatenate(V), np.concatenate(F), mats[m], smooth=False, attrs=dict(lit=np.concatenate(A_))))
def outline(w, d, p, bay, wob=0., ph=0.):
    t = np.linspace(0, 2 * np.pi, 721)[:-1]; c, s = np.cos(t), np.sin(t); x = w / 2 * np.sign(c) * np.abs(c) ** (2 / p); y = d / 2 * np.sign(s) * np.abs(s) ** (2 / p); k = 1 + wob * np.sin(3 * t + ph); P = np.c_[x * k, y * k]; L = np.r_[0, np.cumsum(np.hypot(*(np.roll(P, -1, 0) - P).T))]; n = max(8, int(round(L[-1] / bay))); q = np.arange(n) / n * L[-1]; P2 = np.r_[P, P[:1]]; return np.c_[np.interp(q, L, P2[:, 0]), np.interp(q, L, P2[:, 1])]
def building(B, cx, cy, rot, w, d, nf, sk='lime', z0=0., p=4.5, step=3, cut=.10, bal=1.5, bay=3.4, fh=3.7, seed=0, det=2, twist=0., green=.6, lit=.16, garden=0):
    r = np.random.default_rng(seed); z = z0; sh = np.zeros(2); ww, dd = w, d; cr = lambda a: np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]]); prev = None; ph = r.uniform(0, 6)
    for f in range(nf + 1):
        top = f == nf; gd = garden and f and f % garden == 0
        if step and f and f % step == 0: ww, dd = ww * (1 - cut * r.uniform(.5, 1.3)), dd * (1 - cut * r.uniform(.3, 1.)); sh = sh + np.array([r.uniform(-.3, .3) * w * cut, .35 * d * cut])
        R = cr(rot + twist * f); P = outline(ww, dd, p, bay); n = len(P); T = np.roll(P, -1, 0) - P; T /= np.linalg.norm(T, axis=1)[:, None]; No = np.c_[T[:, 1], -T[:, 0]]; No = (No + np.roll(No, 1, 0)) / 2; No /= np.linalg.norm(No, axis=1)[:, None]; an = np.arctan2(P[:, 1], P[:, 0])
        b = bal * (.62 + .38 * np.sin(2 * an + ph + f * .55)) if det else np.full(n, bal); W = lambda q: (q + sh) @ R.T + [cx, cy]; O, G = W(P + No * b[:, None]), W(P); th = .32; C = W(np.zeros((1, 2)))[0]; O2, G2 = np.roll(O, -1, 0), np.roll(G, -1, 0); z3 = lambda q, zz: np.c_[q, np.full(len(q), zz)]
        B.quad(sk, np.stack([z3(O, z), z3(O2, z), z3(O2, z + th), z3(O, z + th)], 1)); cc = np.repeat(C[None], n, 0); B.quad('pave' if det else sk, np.stack([z3(O, z + th), z3(O2, z + th), z3(cc, z + th), z3(cc, z + th)], 1)); B.quad('soffit', np.stack([z3(O2, z), z3(O, z), z3(cc, z), z3(cc, z)], 1))
        face = np.arctan2(G2[:, 1] - G[:, 1], G2[:, 0] - G[:, 0]); mid = (O + O2) / 2; wd = np.hypot(*(O2 - O).T); ga = np.arctan2(O2[:, 1] - O[:, 1], O2[:, 0] - O[:, 0])
        # planters, rails, planting
        gr = r.random(n) < (green if not top else .9); inn = (G + G2) / 2 - mid; inn /= np.linalg.norm(inn, axis=1)[:, None] + 1e-6
        if det and gr.any(): pc = mid[gr] + inn[gr] * .28; B.box(sk, np.c_[pc, np.full(len(pc), z + th + .28)], np.c_[wd[gr] / 2, np.full(len(pc), .26), np.full(len(pc), .30)], ga[gr])
        for _ in range(6 if det > 1 else 3 if det else 2):
            i = np.where(gr)[0]; k = r.random((len(i), 1)); q = O[i] * k + O2[i] * (1 - k) + inn[i] * .25; B.shrub.append(np.c_[q, np.full(len(i), z + th + (.5 if det else .1)), r.uniform(.6, 1.45, len(i)) * (1 if det > 1 else 1.6 if det else 2.2)])
        if det > 1: i = ~gr; B.box('rail', np.c_[mid[i], np.full(i.sum(), z + th + 1.05)], np.c_[wd[i] / 2, np.full(i.sum(), .03), np.full(i.sum(), .025)], ga[i]); nb = 20; kk = (np.arange(nb) + .5) / nb; q = (O[i][:, None] * (1 - kk)[None, :, None] + O2[i][:, None] * kk[None, :, None]).reshape(-1, 2); B.box('rail', np.c_[q, np.full(len(q), z + th + .52)], (.011, .011, .52), np.repeat(ga[i], nb))
        if prev is not None and det:       # trees and arbours on setbacks
            dpt = np.linalg.norm(prev - C, axis=1).mean() - np.linalg.norm(O - C, axis=1).mean()
            if dpt > 1.2: k = r.random(len(prev)) < .55; q = prev[k] + (C - prev[k]) / np.linalg.norm(C - prev[k], axis=1)[:, None] * r.uniform(1., max(1.1, dpt * .8), k.sum())[:, None]; B.tree.append(np.c_[q, np.full(k.sum(), z + .3 - fh + fh), r.uniform(.5, .95, k.sum())])
        prev = O
        if top:
            k = r.integers(3, 9); a = r.uniform(0, 6.3, k); q = C + np.c_[np.cos(a), np.sin(a)] * (r.uniform(.1, .36, k) * min(ww, dd))[:, None]; B.tree.append(np.c_[q, np.full(k, z + th), r.uniform(.6, 1.1, k)]); m = W(np.array([[0, dd * .12]]))[0]; B.box('tim', np.c_[(W(np.array([[i * ww * .28, dd * .12 + j * dd * .2] for i in (-1, 0, 1) for j in (-1, 1)])), np.full(6, z + 1.9))], (.13, .13, 1.6), rot); B.box('pv', [[*m, z + 3.7]], (ww * .34, dd * .26, .07), rot + twist * f); break
        h = fh - th; gz = z + th; L_ = np.where(r.random(n) < lit * (1. if det > 1 else .35), r.uniform(.35, 1, n), 0) * (not gd); jt = r.normal(0, .006, (n, 2)) * (det > 0)
        if gd:
            q = W(P * .55); q2 = np.roll(q, -1, 0); B.quad('glass', np.stack([z3(q, gz), z3(q2, gz), z3(q2, gz + h), z3(q, gz + h)], 1), L_); k = np.arange(0, n, 2); B.tree.append(np.c_[G[k], np.full(len(k), gz - .2), r.uniform(.55, .8, len(k)) * .8])
        else: B.quad('glass', np.stack([z3(G, gz), z3(G2, gz), z3(G2 + jt, gz + h), z3(G + jt, gz + h)], 1), L_)
        B.box('tim' if det else sk, np.c_[G, np.full(n, gz + h / 2)], (.16, .20, h / 2) if det else (.28, .5, h / 2), face)
        if det > 1 and not gd: g2 = (G + G2) / 2; gw = np.hypot(*(G2 - G).T); [B.box('tim', np.c_[G * (1 - k) + G2 * k, np.full(n, gz + h / 2)], (.03, .05, h / 2), face) for k in (.33, .66)]; B.box('tim', np.c_[g2, np.full(n, gz + h * .74)], np.c_[gw / 2, np.full(n, .045), np.full(n, .03)], face); s2 = r.random(n) < .28; B.box('screen', np.c_[(G * .75 + G2 * .25)[s2] - inn[s2] * .22, np.full(s2.sum(), gz + h / 2)], np.c_[gw[s2] * .24, np.full(s2.sum(), .03), np.full(s2.sum(), h / 2 - .05)], face[s2])
        z += fh
    return z
def tube(name, P, rad, mat, k=6):
    P = np.asarray(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; u = np.cross(T, [0, 0, 1.]); u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; v = np.cross(u, T); a = np.linspace(0, 2 * np.pi, k + 1)[:-1]; V = (P[:, None] + rad * (np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None])).reshape(-1, 3); n = len(P); i = (np.arange(n - 1)[:, None] * k + np.arange(k)[None]).ravel(); j = (np.arange(n - 1)[:, None] * k + (np.arange(k)[None] + 1) % k).ravel(); return V, np.stack([i, j, j + k, i + k], 1)
def strands(name, S_, rad, mat): V, F, k = [], [], 0; [(V.append(a[0]), F.append(a[1] + off)) for a, off in ((lambda L_: zip(L_, np.cumsum([0] + [len(x[0]) for x in L_])))([tube('', s, rad, mat) for s in S_]))]; link(mesh(name, np.concatenate(V), np.concatenate(F), mat))
def bridge(B, M):
    """East River (Brooklyn) Bridge: granite/limestone towers 84.3 m above the 1883 high water, paired 36 m pointed arches"""
    rt = math.atan2(nx[1], nx[0]); wp = lambda c, x, y, z: np.array([*(c + nx * x + ax * y), z])
    for c in (TB, TM):
        cu = bpy.data.curves.new('tower', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
        def spl(P): s = cu.splines.new('POLY'); s.points.add(len(P) - 1); [setattr(s.points[i], 'co', (*q, 0, 1)) for i, q in enumerate(P)]; s.use_cyclic_u = True
        spl([(-20.6, 28), (20.6, 28), (20.1, 73.5), (-20.1, 73.5)])
        for cx in (-8.6, 8.6):
            hw, zs, za = 5.15, 52., 66.; Rr = ((za - zs) ** 2 + hw ** 2) / (2 * hw); t1 = math.asin((za - zs) / Rr); t = np.linspace(0, t1, 14); ar = [(cx + hw - Rr + Rr * math.cos(q), zs + Rr * math.sin(q)) for q in t]; al = [(2 * cx - x, z) for x, z in ar[::-1]]; spl([(cx - hw, 29.2), (cx + hw, 29.2)] + ar + al[1:])
        cu.extrude = 6.3; o = bpy.data.objects.new('tower', cu); link(o); cu.materials.append(M['stone']); o.rotation_euler = (math.pi / 2, 0, rt); o.location = (*c, 0); R = rt
        B.box('stone', [wp(c, 0, 0, 11)], (21.6, 8.9, 17.2), R); B.box('stone', [wp(c, 0, 0, -3)], (22.6, 9.9, 5.), R); B.box('stone', [wp(c, 0, 0, 27.6)], (22.1, 9.4, .9), R)
        for x, hw in ((-18.3, 2.5), (0, 2.1), (18.3, 2.5)):
            for s in (-1, 1): B.box('stone', [wp(c, x, s * 7.0, 48)], (hw, 1.5, 20), R); B.box('stone', [wp(c, x, s * 6.6, 69.5)], (hw * .86, 1.2, 4.), R); B.box('stone', [wp(c, x, s * 8.9, 11)], (hw * 1.15, 1.1, 16.6), R)
        for k, (e, h, zz) in enumerate(((.5, .55, 73.9), (1.0, .5, 74.9), (1.5, .45, 75.8), (.4, .9, 77.1))): B.box('stone', [wp(c, 0, 0, zz)], (20.2 + e, 6.6 + e, h), R)
        B.shrub.append(np.array([[*wp(c, x, y, 78)[:2], 78., s] for x, y, s in zip(rng.uniform(-19, 19, 46), rng.uniform(-6, 6, 46), rng.uniform(.5, 1.5, 46))]))
    X = (-12.6, -4.4, 4.4, 12.6); deck = lambda s: 30.5 + 5.2 * np.sin(np.clip(s / 486.3, 0, 1) * np.pi) + np.minimum(s, 0) * .035; st, su = [], []; sag = lambda s: 36.8 + (76.2 - 36.8) * (2 * s / 486.3 - 1) ** 2; side = lambda s, L0=284.: 76.2 + (s / L0) * (76.2 - 24) + 14 * ((s / L0 + .5) ** 2 - .25) * 1.2
    sp = np.linspace(0, 486.3, 120); sb = np.linspace(-284, 0, 60); sm = np.linspace(0, 284, 60)
    for x in X: st += [np.array([wp(TB, x, s, sag(s)) for s in sp]), np.array([wp(TB, x, s, side(s)) for s in sb]), np.array([wp(TB, x, 486.3 + s, side(-s)) for s in sm])]
    strands('cables', st, .30, M['cable'])
    for x in X:
        for s in np.arange(4, 484, 4.6): su.append([wp(TB, x, s, deck(s)), wp(TB, x, s, sag(s))])
        for s in np.arange(-278, -3, 4.6):
            if side(s) > deck(s) + 1: su.append([wp(TB, x, s, deck(s)), wp(TB, x, s, side(s))])
        for k in range(1, 17):
            d = k * 7.2; su += [[wp(TB, x, 0, 75.5), wp(TB, x, d, deck(d))], [wp(TB, x, 0, 75.5), wp(TB, x, -d, deck(-d))], [wp(TB, x, 486.3, 75.5), wp(TB, x, 486.3 - d, deck(486.3 - d))]]
    strands('suspenders', [np.array(q) for q in su], .045, M['cable'])
    for a in np.arange(-320, 800, 4.6):                                            # rebuilt deck: timber-steel box, planted edges, silent trams in the middle
        c = wp(TB, 0, a + 2.3, float(deck(a + 2.3))); B.box('tim', [c - [0, 0, .5]], (13.3, 2.32, .35), rt); B.box('lime', [c + [0, 0, .0]], (13.9, 2.32, .14), rt)
        for s in (-13.6, 13.6): q = wp(TB, s, a + 2.3, c[2] + .55); B.box('rail', [q + [0, 0, .5]], (.05, 2.3, .05), rt); B.box('lime', [q - [0, 0, .1]], (.5, 2.3, .4), rt); B.box('cable', [wp(TB, s, a, c[2] - 1.6)], (.14, .14, 1.4), rt); B.box('cable', [wp(TB, s, a + 2.3, c[2] - 3.)], (.16, 2.32, .16), rt); B.shrub.append(np.array([[*wp(TB, s, a + v, 0)[:2], c[2] + .8, rng.uniform(.8, 1.7)] for v in (.6, 2.2, 3.8)]))
        if rng.random() < .16: B.tree.append(np.array([[*wp(TB, rng.choice([-10.5, 10.5]), a, 0)[:2], c[2] + .1, rng.uniform(.5, .8)]]))
def mats():
    M = {}
    def simple(n, tid, size, tint=(1, 1, 1), sat=1., val=1., bs=.35, rough=None, dirt=.35):
        m, g, b = new_mat(n); c, r, h = pbr(g, tid, size, box=True, detile=False, sat=sat, val=val, tint=tint); P = g('ShaderNodeNewGeometry').outputs['Position']; st = g('ShaderNodeMapping', {'Vector': P, 'Scale': (1.6, 1.6, .16)}).outputs[0]; c = g.mix(g.ramp(g.noise(st, 1., 6, .65), [(.42, 0), (.75, dirt)]), c, (.16, .135, .11)); g.set(b, 'Base Color', c); g.set(b, 'Roughness', r if rough is None else rough); g.set(b, 'Normal', bump(g, h, bs, .02)); M[n] = m; return g, b
    simple('lime', 'clay_plaster', 3.5, (1.02, .97, .90), .45, 1.25); simple('terra', 'clay_plaster', 3., (.86, .56, .43), .72, 1.02); simple('sand', 'concrete_wall_004', 5., (1.05, .90, .72), .8, 1.15); simple('tim', 'japanese_cedar_planks', 2.4, (.98, .90, .82), .42, .92, .5, dirt=.4); simple('soffit', 'hinoki_planks', 2.6, (1., .88, .74), .5, .9, .3, dirt=.2); simple('screen', 'hinoki_planks', 1.2, (.95, .76, .58), .6, .8, .5); simple('pave', 'granite_tile_03', 2.4, (1, .95, .88), .6, 1.0)
    g, b = simple('stone', 'medieval_blocks_02', 5.2, (.97, .91, .83), .34, .80, 1., dirt=.75); snow_cap(M['stone'], .62, .95, (.11, .125, .05), .75, .9)
    m, g, b = new_mat('glass'); a = g('ShaderNodeAttribute', attribute_name='lit').outputs['Fac']; P = g('ShaderNodeNewGeometry').outputs['Position']; g.set(b, 'Base Color', g.mix(g.ramp(g.noise(P, .30, 3), [(.3, 0), (.75, 1)]), (.020, .026, .028), (.060, .058, .052))); b.inputs['Roughness'].default_value = .06; b.inputs['IOR'].default_value = 2.5; g.set(b, 'Emission Color', g.mix(g.noise(P, .9, 3), (1., .52, .22), (1., .74, .46))); g.set(b, 'Emission Strength', g.m('MULTIPLY', g.m('MULTIPLY', a, .42), g.ramp(g.noise(P, 1.7, 3), [(.35, .2), (.65, 1.)]))); M['glass'] = m
    for n, c, r, me in (('rail', (.16, .115, .075), .42, 1.), ('pv', (.012, .018, .035), .12, 0.), ('cable', (.33, .31, .28), .5, .6)): m, g, b = new_mat(n); g.set(b, 'Base Color', (*c, 1)); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; M[n] = m
    return M
def build():
    S = reset(26); r = np.random.default_rng(8); M = mats(); B = Bx()
    # --- ground: granite promenade, tidal marsh terrace, far shores
    m, g, b = new_mat('ground'); at = lambda n: g('ShaderNodeAttribute', attribute_name=n).outputs['Fac']; P = g('ShaderNodeNewGeometry').outputs['Position']; c1, r1, h1 = pbr(g, 'granite_tile_03', 2.4, detile=False, sat=.6, tint=(1, .95, .88)); c2, r2, h2 = pbr(g, 'brown_mud_02', 2.5, sat=.9, val=.6); veg = g.mix(g.noise(P, .03, 5), (.050, .075, .022), (.15, .135, .06)); c = g.mix(at('pav'), g.mix(at('veg'), c2, veg), c1); g.set(b, 'Base Color', c); g.set(b, 'Roughness', g.mix(at('pav'), g.mix(at('wet'), (.8, .8, .8), (.3, .3, .3)), r1)); g.set(b, 'Normal', bump(g, g.mix(at('pav'), h2, h1), .6, .05))
    z_ = g('ShaderNodeSeparateXYZ', {0: P}).outputs[2]; em = g('ShaderNodeEmission', {'Color': (.055, .075, .065, 1)}); dp = g.m('MULTIPLY', g.ramp(g.m('SUBTRACT', ZW + .5 - .35, z_), [(.45, 0), (.6, 1)]), g('ShaderNodeLightPath').outputs['Is Camera Ray']); g.set(next(n for n in g.n if n.type == 'OUTPUT_MATERIAL'), 'Surface', g('ShaderNodeMixShader', {0: dp, 1: b, 2: em}).outputs[0])
    def shade(x, y, z, nz): _, e = near(x, y); R = np.hypot(x, y); return dict(pav=1. * (e > 0) * (R < 330), veg=sst(.1, .5, z + .3) * (R > 300) + .7 * sst(-1.5, -.8, z) * (e <= 0) * (R < 300), wet=1 - sst(ZW + .05, ZW + .5, z))
    polar_grid(H, m, r0=.5, r1=9000, nr=900, na=1500, ang=(-85, 85), shade=shade)
    # kerbs and planted edge of the promenade
    xs = np.arange(-60, 24, 1.2); sl = np.arctan(.5 / 9 * np.cos((xs + .6) / 9)); B.box('sand', np.c_[xs + .6, edge(xs + .6), np.full(len(xs), .11)], (.604, .24, .34), sl); ys = np.arange(5.6, 190, 1.2); B.box('sand', np.c_[quay(ys + .6), ys + .6, np.full(len(ys), .0)], (.28, .66, .34), -np.arctan(.42)); B.box('sand', np.c_[quay(ys + .6) + .1, ys + .6, np.full(len(ys), -1.6)], (.35, .66, 1.5), -np.arctan(.42))
    B.box('sand', np.c_[xs + .6, edge(xs + .6) - 1.75, np.full(len(xs), .11)], (.604, .11, .24), sl)
    for i, y in enumerate(np.arange(14, 180, 11.)): x = quay(y) + 1.1; B.box('rail', [[x, y, 1.9]], (.045, .045, 1.9)); B.box('rail', [[x - .5, y, 3.78]], (.62, .05, .03)); B.box('lamp', [[x - .85, y, 3.73]], (.22, .045, .012))
    # --- right bank: Fulton quarter terraces (the near ones carry full joinery detail)
    q = lambda y, o: (float(quay(y)) + o, y); rq = -math.atan(.42) + math.pi / 2
    building(B, *q(26, 21), rq, 30, 24, 6, 'lime', seed=1, step=2, cut=.13, bal=1.9); building(B, *q(58, 20), rq + .06, 27, 21, 7, 'terra', seed=2, step=3, cut=.12, p=6, bal=1.6); building(B, *q(88, 15), rq - .04, 21, 17, 5, 'sand', seed=3, step=2, cut=.14, p=3.2, bal=1.8)
    building(B, 72, 8, .3, 34, 26, 9, 'sand', seed=4, step=3, det=1, p=5); building(B, 108, 20, .5, 30, 26, 11, 'lime', seed=5, det=1, step=3); building(B, 92, -18, .1, 36, 28, 12, 'terra', seed=6, det=1, step=4)
    k = 20
    for (s, l, w, d, nf, sk, p) in ((-90, 52, 30, 26, 14, 'terra', 4), (-40, 60, 28, 28, 19, 'lime', 2.6), (-130, 70, 36, 28, 17, 'sand', 5), (10, 58, 30, 24, 12, 'sand', 3.4), (40, 84, 34, 30, 23, 'terra', 3), (-70, 108, 30, 30, 27, 'lime', 2.4), (-10, 120, 34, 32, 31, 'sand', 3), (60, 130, 38, 30, 26, 'lime', 4), (95, 92, 30, 26, 15, 'lime', 3), (130, 120, 34, 28, 20, 'terra', 4), (-150, 130, 36, 34, 29, 'lime', 2.6), (170, 150, 36, 30, 24, 'sand', 3)): c = TB + ax * s + nx * l; building(B, *c, AX + r.normal(0, .12), w, d, nf, sk, p=p, seed=k, det=1, step=5, cut=.09, bay=4., bal=1.7, twist=r.choice([0, 0, .012]), garden=9 if nf > 18 else 0, green=.5); k += 1
    # --- Manhattan and the far East River shore: placed on real land, on raised ground
    T = []; n = 0
    for _ in range(5000):
        yw, D = math.radians(r.uniform(-13, 76)), r.uniform(690, 2500); x, y = -D * math.sin(yw), D * math.cos(yw)
        if float(DM(np.array([x - 0.]), np.array([y]))[0]) < 1.5 or any((x - a) ** 2 + (y - b_) ** 2 < 74 ** 2 for a, b_ in T): continue
        sa = (np.array([x, y]) - TB) @ nx
        if abs(sa) < 42 and D < 1300: continue
        T.append((x, y)); core = math.exp(-((math.degrees(yw) - 44) / 15) ** 2); nf = int(7 + r.gamma(2., 3.2) + core * r.uniform(8, 52) * (D < 1700) + (D > 1700) * r.uniform(0, 16)); w = r.uniform(26, 44) + nf * .12; building(B, x, y, AX + r.normal(0, .5), w, w * r.uniform(.7, 1.), nf, r.choice(['lime', 'terra', 'sand', 'lime']), z0=.2, p=r.choice([2.3, 3, 4.5]), seed=k, det=0, step=int(r.integers(7, 15)) if nf > 20 else 4, cut=.13, bay=5.4, bal=1.2, twist=r.choice([0, 0, .01, -.008]), garden=int(r.integers(9, 14)) if nf > 18 else 0, green=.34, lit=.10); k += 1
        if len(T) >= 86: break
    bridge(B, M); lm, lg, lb = new_mat('lamp'); lg.set(lb, 'Emission Color', (1, .72, .42, 1)); lb.inputs['Emission Strength'].default_value = 6; M['lamp'] = lm
    print('DBG towers', len(T)); B.build(M)
    # --- planting: terraces, streets, marsh
    sh = ph('shrub_02', '', 2) + ph('searsia_lucida', 'lucida_f', 2) + ph('searsia_lucida', 'lucida_g', 2); [add_aov(mm, 'sway', .03) for mm in {mm for o in sh for mm in o.data.materials}]; X = np.concatenate(B.shrub); D = np.hypot(X[:, 0], X[:, 1]); scatter('terrace_green', sh, X[:, :3], X[:, 3] * r.uniform(.8, 1.3, len(X)))
    hw = ph('island_tree_01', 'island_tree_01_LOD1') + ph('tree_small_02', 'tree_small_02_LOD1')
    for o in hw:
        for mm in o.data.materials:
            if mm and 'lea' in mm.name.lower(): add_aov(mm, 'sway', .05)
    X = np.concatenate(B.tree); St = np.array([(x, y, 0, s) for x, y, s in [(-8.5, 7.4 - 2.2, 1.35), (-13.5, 4.6, 1.5), (-20, 4.9, 1.6), (-28, 4.5, 1.7), (-38, 4.4, 1.6), (13.5, 4.2, 1.25), (18.5, 1.2, 1.5)]] + [(quay(y) + o, y, 0, s) for y, o, s in [(11, 5, 1.3), (16, 4.4, 1.2), (42, 4.6, 1.35), (47, 6, 1.5), (74, 5, 1.3), (79, 9, 1.5), (104, 8, 1.6), (112, 14, 1.8), (120, 7, 1.6), (128, 16, 1.9), (136, 8, 1.7), (146, 18, 2.), (152, 7, 1.7), (164, 12, 1.9), (172, 20, 1.8), (110, 26, 1.9), (135, 30, 2.)]] + [(quay(y) + o, y, 0, s) for y, o, s in zip(r.uniform(100, 235, 40), r.uniform(5, 62, 40), r.uniform(1.4, 2.3, 40))]); X = np.concatenate([X, St]); scatter('trees', hw, X[:, :3] - [0, 0, .06], X[:, 3] * r.uniform(.9, 1.15, len(X)))
    far = []
    for _ in range(2600):
        yw, Dd = math.radians(r.uniform(-14, 78)), r.uniform(640, 1500); x, y = -Dd * math.sin(yw), Dd * math.cos(yw); h = float(H(np.array([x]), np.array([y]))[0])
        if h > 0: far.append((x, y, h, r.uniform(1.6, 3.2)))
    far = np.array(far); scatter('far_trees', hw, far[:, :3] - [0, 0, .2], far[:, 3])
    sg1 = leaf_mat('spartina', (.15, .20, .05), (.30, .30, .10), .35, .5, .12, (.42, .36, .17)); sg2 = leaf_mat('spartina_dead', (.44, .35, .19), (.34, .26, .13), .25, .7, .12); ga = [blades(f'sp{i}', [sg1, sg2], 20 + i, h=(.7, 1.25 + .1 * i), w=.0045) for i in range(5)]; X = np.c_[r.uniform(-60, 24, 5200), r.uniform(6.6, 16, 5200)]; z = H(*X.T); X = X[(z > ZW - .12) & (z < -.25) & (pn(X[:, 0] / 2.6, X[:, 1] / 2.6, 12) > -.18) & ((X[:, 1] > 8.0) | (np.abs(X[:, 0]) > 3))]; Xq = np.c_[r.uniform(4, 112, 16000), r.uniform(8, 215, 16000)]; zq = H(*Xq.T); Xq = Xq[(zq > ZW - .10) & (zq < -.25) & (Xq[:, 0] > 23.5) & (pn(Xq[:, 0] / 5, Xq[:, 1] / 5, 13) > -.25)]; scatter('quaymarsh', ga, np.c_[Xq, H(*Xq.T) - .03], r.uniform(.75, 1.15, len(Xq))); scatter('marsh', ga, np.c_[X, H(*X.T) - .03], r.uniform(.6, 1.0, len(X)))
    X = np.c_[r.uniform(-40, 24, 420), edge(np.zeros(420)) * 0 + r.uniform(-1.6, -.3, 420)]; X[:, 1] += edge(X[:, 0]); k = r.random(len(X)) < .55; scatter('bedgrass', ga, np.c_[X[k], np.full(k.sum(), .1)], r.uniform(.32, .55, k.sum())); scatter('bedshrub', sh, np.c_[X[~k], np.full((~k).sum(), .1)], r.uniform(.35, .7, (~k).sum()))
    # --- oyster-reef breakwaters with marsh islands behind them
    rk = ph('coast_rocks_05', '', 3) + ph('namaqualand_boulder_02', '', 2) + ph('namaqualand_boulder_06', '', 2)
    for o in rk: [snow_cap(mm, .35, .8, (.10, .10, .055), .8, 3.) for mm in {mm for mm in o.data.materials} ]
    for a0, a1, D0, nn in ((-4, 20, 44, 60), (26, 52, 52, 70), (-20, -6, 66, 40), (54, 74, 46, 50)): a = np.radians(r.uniform(a0, a1, nn)); d = D0 + r.normal(0, 1.1, nn) + 5 * np.sin(a * 5); scatter(f'reef{a0}', rk, np.c_[-d * np.sin(a), d * np.cos(a), np.full(nn, ZW - .10) + r.uniform(-.12, .10, nn)], r.uniform(.25, .7, nn)); a = np.radians(r.uniform(a0 + 2, a1 - 2, nn * 9)); d = D0 + 5 * np.sin(a * 5) + 2. + np.abs(r.normal(0, 1.8, nn * 9)); scatter(f'isle{a0}', ga, np.c_[-d * np.sin(a), d * np.cos(a), np.full(len(a), ZW - .05)], r.uniform(.75, 1.1, len(a)))
    sun(SUN_AZ, SUN_EL, 5.0, (1, .83, .60), .7); sky('qwantani_late_afternoon_puresky', .95, clamp=6., rot=skyrot(216, SUN_AZ), sat=.95, tint=(1.05, 1., .93), horizon=((.98, .86, .70), .09, .55)); return S
if __name__ == '__main__': run('brooklyn', build, water=ZW)
