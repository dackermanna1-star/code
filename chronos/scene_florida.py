"""FLORIDA, 3000 BC (c. 5 ka).
Evidence: the Everglades' peat-forming marshes were only just establishing (large-scale onset ~5,000 yr BP); seas stood a few metres lower and were still
rising; sawgrass, waterlily, cypress, cabbage palm, saw palmetto and hardwood hammocks are all in the pollen/peat record. The megafauna had been extinct for
~7,000 years, so: American alligator, wood stork, white wading birds - no mammoths, no dinosaurs."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flora import *
ZW = -.35; SUN_AZ, SUN_EL = 104, 22
def shore(x, y):
    """>0 on land (metres from the waterline)"""
    b = 3.1 + .7 * np.sin(x * .55 + 1) + .5 * fbm(x / 3.5, x * 0, 1, 3, seed=3) - y                                # near bank
    rx, ry = x - 13.5, y - 9; a = .5; u, v = rx * math.cos(a) + ry * math.sin(a), -rx * math.sin(a) + ry * math.cos(a); r = np.maximum(b, 5.0 - np.hypot(u / 2.1, v / 1.0) + 1.1 * fbm(x / 5, y / 5, 1, 4, seed=4))  # sandy point on the right
    far = y - (62 + 16 * fbm(x / 60, x * 0, 1, 3, seed=5) + .22 * np.abs(x + 15)); hm = 15 - np.hypot((x - 30) / 1.9, y - 92) ; return np.maximum(np.maximum(r, np.minimum(far, .6)), hm)
def hf(x, y):
    s = shore(x, y); R = np.hypot(x, y); z = ZW + np.where(s > 0, .36 * (1 - np.exp(-np.maximum(s, 0) * .55)) + .012 * np.minimum(s, 30), -1.15 * (1 - np.exp(np.minimum(s, 0) * .32))); z = z + sst(-.2, 1.2, s) * (.07 * fbm(x / 1.6, y / 1.6, 1, 5, seed=6) + .03 * fbm(x / .35, y / .35, 1, 3, seed=7)); marsh = sst(45, 62, y) * (s > 0); return np.where(marsh > 0, np.minimum(z, ZW + .07 + .05 * fbm(x / 4, y / 4, 1, 3, seed=8)), z) 
def H(x, y): return hf(np.asarray(x, float), np.asarray(y, float))
def pick(r, n, xr, yr, cond): 
    P = np.c_[r.uniform(*xr, n * 30), r.uniform(*yr, n * 30)]; k = cond(P[:, 0], P[:, 1]); return P[k][:n]
def glb(uid): 
    a = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SP}/dl/obj/glb/{uid}.glb'); o = [q for q in bpy.data.objects if q not in a and q.type == 'MESH']; return o
def build():
    S = reset(28); r = np.random.default_rng(21); m, g, b = new_mat('ground'); geo = g('ShaderNodeNewGeometry'); P = geo.outputs['Position']; at = lambda n: g('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    c1, r1, h1 = pbr(g, 'brown_mud_leaves_01', 1.9, detile=False); c2, r2, h2 = pbr(g, 'coast_sand_01', 2.1, detile=False, tint=(1.06, 1.03, .97), val=1.15); f = at('sand'); c = g.mix(f, c1, c2); wet = at('wet'); c = g.mix(1., c, g.ramp(wet, [(0, 1.), (1, .42)]), 'MULTIPLY'); g.set(b, 'Base Color', c); g.set(b, 'Roughness', g.m('MAXIMUM', g.mix(wet, g.mix(f, r1, r2), (.3,) * 3), g.ramp(g.m('SUBTRACT', ZW + .5, g('ShaderNodeSeparateXYZ', {0: P}).outputs[2]), [(.495, 0), (.505, .9)]))); g.set(b, 'Normal', bump(g, g.mix(f, h1, h2), .9, .035))
    em = g('ShaderNodeEmission', {'Color': (.30, .33, .36, 1)}); dp = g.m('MULTIPLY', g.ramp(g.m('SUBTRACT', ZW + .5 - .17, g('ShaderNodeSeparateXYZ', {0: P}).outputs[2]), [(.47, 0), (.53, 1)]), g('ShaderNodeLightPath').outputs['Is Camera Ray'])      # the deep bed is invisible under blackwater: keep it neutral so blade edges don't pick up a dark fringe
    g.set(next(n for n in g.n if n.type == 'OUTPUT_MATERIAL'), 'Surface', g('ShaderNodeMixShader', {0: dp, 1: b, 2: em}).outputs[0])
    def shade(x, y, z, nz): s = shore(x, y); return dict(sand=sst(-.25, .2, sst(5, 9, x + 2 * fbm(x / 3, y / 3, 1, 3, seed=9)) * (1 - sst(24, 34, y)) - .55 * sst(3.2, 5.5, s) + .35 * fbm(x / 1.4, y / 1.4, 1, 4, seed=12)), wet=1 - sst(ZW + .03, ZW + .16, z + .03 * fbm(x / .8, y / .8, 1, 3, seed=10)))
    polar_grid(hf, m, r0=.4, r1=2600, nr=900, na=1500, ang=(-85, 85), shade=shade)
    # --- materials
    bk = bark_mat('cypress_bark', 'japanese_cedar_bark', 1.6, .55, (.95, .90, .84), .6, 1.55, moss=(.10, .13, .05), waterline=ZW); needle = leaf_mat('cypress_leaf', (.085, .17, .028), (.16, .25, .045), .42, .5, .09); tilla = leaf_mat('spanish_moss', (.27, .30, .24), (.38, .40, .32), .3, .8, .16)
    pb = bark_mat('palm_bark', 'palm_tree_bark', 1., .5, (.9, .88, .84), .7, .9); fr = leaf_mat('palm_frond', (.05, .115, .022), (.10, .17, .035), .3, .33, .10, (.16, .19, .05)); dead = leaf_mat('dead_frond', (.24, .165, .09), (.33, .24, .14), .2, .7, .06); stm = leaf_mat('petiole', (.12, .17, .05), (.17, .20, .07), .1, .4, .05)
    saw = leaf_mat('sawgrass', (.11, .165, .035), (.20, .23, .07), .32, .42, .17, (.36, .31, .14)); sawd = leaf_mat('sawgrass_dead', (.40, .31, .17), (.30, .22, .11), .25, .7, .17)
    # --- cypress swamp, left
    trees = [cypress('cyA', [bk, needle, tilla], 1, 22, .46, 15000), cypress('cyB', [bk, needle, tilla], 2, 18, .33, 12000, 120, .38), cypress('cyC', [bk, needle, tilla], 3, 25, .55, 16000, 170, .5)]
    near = [(-4.4, 11.0, 0, 1.0), (-8.6, 9.6, 2, .95), (-7.0, 16.5, 1, 1.05), (-2.0, 23, 2, 1.05), (-12.5, 14.5, 1, 1.1), (-11.5, 21, 0, 1.05), (-16, 11.5, 0, 1.), (-5.6, 29, 1, 1.), (5.4, 39, 1, .92), (-18, 25, 2, 1.0), (-22, 17, 1, 1.)]
    A = pick(r, 120, (-95, 1), (22, 120), lambda x, y: (x < -4 - .30 * (y - 20)) | ((y > 48) & (x < -6) & (pn(x / 20, y / 20, 30) > .05))); keep = []
    for p in A:
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > 11 for q in keep + [n[:2] for n in near]): keep.append(tuple(p))
    Pn = np.array([(x, y, min(float(H(x, y)), ZW - .25) + .35) for x, y, *_ in near] + [(x, y, min(float(H(x, y)), ZW - .1) + .35) for x, y in keep]); scatter('cypress', trees, Pn, np.r_[[n[3] for n in near], r.uniform(.72, 1.12, len(keep))], pick=np.r_[[n[2] for n in near], r.integers(0, 3, len(keep))])
    kn = [knee(f'knee{i}', bk, i) for i in range(6)]; K = np.concatenate([np.array([x, y]) + (lambda a, d: np.c_[d * np.cos(a), d * np.sin(a)])(r.uniform(0, 6.3, 9), r.uniform(.9, 2.9, 9)) for x, y, *_ in near]); scatter('knees', kn, np.c_[K, np.minimum(H(*K.T), ZW - .1) + .1], r.uniform(.6, 1.25, len(K)))
    # --- cabbage palms + palmetto: right point, hammocks
    sb = [sabal(f'sabal{i}', [pb, fr, dead, stm], i, h) for i, h in enumerate((5.2, 7.5, 9.6, 3.2))]; Q = [(12.2, 12.6, 1, 1.), (14.9, 11.0, 2, 1.), (14.4, 14.6, 0, 1.), (16.8, 14.5, 1, 1.05), (18.5, 10.8, 2, .95), (11.2, 13.2, 3, .9), (21, 16, 0, 1.1), (15.2, 17.8, 2, 1.1), (23, 12, 1, 1.)]; B = pick(r, 46, (6, 62), (80, 104), lambda x, y: (shore(x, y) > 2)); B2 = pick(r, 60, (-120, 190), (150, 420), lambda x, y: pn(x / 45, y / 60, 31) > .12)
    X = np.r_[[q[:2] for q in Q], B, B2]; scatter('sabals', sb, np.c_[X, H(*X.T) - .05], np.r_[[q[3] for q in Q], r.uniform(.8, 1.25, len(B) + len(B2))], pick=np.r_[[q[2] for q in Q], r.integers(0, 3, len(B) + len(B2))], tilt=r.normal(0, .05, (len(X), 2)))
    pm = [palmetto(f'pmto{i}', [pb, fr, dead, stm], 40 + i) for i in range(4)]; X = np.r_[pick(r, 34, (7.5, 26), (10.5, 22), lambda x, y: shore(x, y) > 2.6), pick(r, 90, (4, 66), (78, 104), lambda x, y: shore(x, y) > 1), [(-3.3, 1.2), (4.6, .9)]]; scatter('palmettos', pm, np.c_[X, H(*X.T) - .03], r.uniform(.75, 1.35, len(X)))
    # --- hardwood hammocks (scanned broadleaf trees)
    hw = ph('island_tree_01', 'island_tree_01_LOD1') + ph('tree_small_02', 'tree_small_02_LOD1')
    for o in hw:
        for mm in o.data.materials:
            if mm and 'lea' in mm.name.lower(): add_aov(mm, 'sway', .07)
    X = np.r_[pick(r, 42, (4, 66), (80, 106), lambda x, y: shore(x, y) > 1.5), pick(r, 260, (-260, 330), (150, 620), lambda x, y: pn(x / 45, y / 60, 31) > .02)]; scatter('hardwood', hw, np.c_[X, H(*X.T) - .1], r.uniform(1.5, 2.7, len(X)))
    # --- sawgrass marsh, near tussocks
    sg = [blades(f'saw{i}', [saw, sawd], 60 + i, h=(1.0, 1.9 + .1 * i)) for i in range(5)]; X = np.r_[pick(r, 120, (-3.2, 9), (30, 46), lambda x, y: pn(x / 4, y / 4, 33) > .15), pick(r, 9000, (-60, 110), (52, 150), lambda x, y: (shore(x, y) > -.5) & (np.hypot((x - 30) / 1.9, y - 92) > 13)), pick(r, 7, (-5, -2.2), (3.0, 4.4), lambda x, y: shore(x, y) < .3), pick(r, 9, (4.6, 8.5), (2.4, 4.6), lambda x, y: np.abs(shore(x, y)) < .7), pick(r, 34, (17, 30), (3, 9), lambda x, y: np.abs(shore(x, y)) < 1.2), pick(r, 60, (-24, -7), (7, 20), lambda x, y: pn(x / 2.5, y / 2.5, 35) > .3)]; sc = r.uniform(.75, 1.15, len(X)); scatter('sawgrass', sg, np.c_[X, np.maximum(H(*X.T), ZW - .25)], sc)
    X = pick(r, 9000, (-420, 560), (150, 900), lambda x, y: pn(x / 45, y / 60, 31) < .1); scatter('sawfar', sg, np.c_[X, np.full(len(X), ZW)], np.c_[r.uniform(3, 6, len(X)), r.uniform(3, 6, len(X)), r.uniform(.8, 1.15, len(X))])
    # --- water lilies
    lm, lg, lb = new_mat('pad'); rn = lg('ShaderNodeObjectInfo').outputs['Random']; lc = lg.mix(rn, (.045, .11, .02), (.12, .17, .035)); lc = lg.mix(lg.ramp(lg.noise(lg('ShaderNodeUVMap').outputs[0], 2.5, 5), [(.62, 0), (.72, .7)]), lc, (.28, .17, .05)); lg.set(lb, 'Base Color', lc); lb.inputs['Roughness'].default_value = .22
    pads = [lilypad(f'pad{i}', lm, i) for i in range(6)]; C = np.array([(-1.2, 7.2), (.6, 9.0), (2.6, 12.5), (-.6, 14), (4.5, 17), (1.5, 20), (-3.5, 19.5), (4.0, 8.0), (7, 25), (0, 27), (3.2, 31)]); X = np.concatenate([c + r.normal(0, (.55 + .05 * c[1], .5 + .06 * c[1]), (int(60 + 4 * c[1]), 2)) for c in C]); X = X[shore(*X.T) < -.25]; keep = []
    cell = {}
    for p in X:
        k = (int(p[0] / .3), int(p[1] / .3)); 
        if all(np.hypot(*(p - q)) > .25 for i in (-1, 0, 1) for j in (-1, 0, 1) for q in cell.get((k[0] + i, k[1] + j), [])): cell.setdefault(k, []).append(p); keep.append(p)
    X = np.array(keep); scatter('pads', pads, np.c_[X, np.full(len(X), ZW + .006)], r.uniform(.75, 1.2, len(X)), tilt=r.normal(0, .012, (len(X), 2)))
    wm = leaf_mat('petal', (.86, .85, .84), (.80, .76, .78), .25, .45, 0); ym = leaf_mat('stamen', (.75, .48, .03), (.8, .55, .06), .1, .5, 0); fl = [lilyflower(f'lily{i}', [wm, ym], i) for i in range(3)]; Y = X[r.choice(len(X), 34, False)] + .16; scatter('lilies', fl, np.c_[Y, np.full(len(Y), ZW + .03)], r.uniform(.8, 1.15, len(Y)))
    # --- bank dressing: ferns, fallen wood
    fe = ph('fern_02'); [add_aov(mm, 'sway', .035) for mm in {mm for o in fe for mm in o.data.materials}]; X = np.r_[pick(r, 26, (-5.5, -1.6), (.8, 2.9), lambda x, y: shore(x, y) > .25), pick(r, 16, (3.2, 7), (.8, 4), lambda x, y: shore(x, y) > .3), pick(r, 50, (9, 24), (11, 20), lambda x, y: shore(x, y) > 1.8)]; scatter('ferns', fe, np.c_[X, H(*X.T) - .02], r.uniform(.5, .95, len(X)))
    lg1 = ph('dead_tree_trunk_02', '', 1)[0]; lg2 = ph('dead_tree_trunk')[0]; inst(lg1, (2.9, 6.6, ZW + .02), 2.55, 1.0, rx=.1); inst(lg2, (-2.6, 2.5, float(H(-2.6, 2.5)) + .06), .5, .8); inst(lg1, (-13, 12.5, ZW), .8, 1.2)
    db = ph('dry_branches_medium_01') + ph('bark_debris_01', '', 2); X = pick(r, 60, (-6, 12), (.6, 10), lambda x, y: shore(x, y) > .1); scatter('debris', db, np.c_[X, H(*X.T) + .01], r.uniform(.5, 1.1, len(X)), tilt=np.c_[np.full(len(X), 0), r.uniform(-.1, .1, len(X))])
    if os.path.exists(f'{AS}/gator.blend'):
        with bpy.data.libraries.load(f'{AS}/gator.blend') as (f_, t_): t_.objects = f_.objects
        for o in t_.objects:
            if o.name.startswith('gator'): link(o, loc=(8.1, 8.7, float(H(8.1, 8.7)) - .03), rot=(0, 0, -.72))
            if o.name.startswith('stork'): link(o, hide=True)
        st_ = [o for o in t_.objects if o.name.startswith('stork')]
        for (x, y, k, rz, s) in ((1.9, 22.5, 0, .6, 1.), (3.1, 24.0, 1, 2.6, .97), (-.9, 31, 1, 4., 1.02), (6.5, 33, 0, 2.2, .98), (-6.1, 20.5, 0, 5.4, 1.)): 
            if st_: inst(st_[k % len(st_)], (x, y, max(float(H(x, y)), ZW - .28)), rz, s)
    sun(SUN_AZ, SUN_EL, 5.2, (1, .84, .62), .9); sky('qwantani_morning_puresky', 1.15, clamp=5., rot=skyrot(216, SUN_AZ), sat=.92, tint=(1.03, 1., .95), horizon=((1.05, 1.0, .90), .10, .55)); return S
if __name__ == '__main__': run('florida', build, water=ZW)
