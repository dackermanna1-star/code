from dress import *
def sapling(r, h=2.7):
    """a self-sown tree reaching for the hole in the roof; leaves are scanned sprigs"""
    P_, tips = [], []
    def grow(p, d, L, rad, lv):
        n = 7; pts = [p]; dd = d.copy()
        for i in range(n): dd = nrm(dd + r.normal(size=3) * .11 + np.array([0, 0, .10 if lv else .04])); pts.append(pts[-1] + dd * L / n)
        P_.append(tube(spline(np.array(pts), 12), np.linspace(rad, rad * .5, 12), 8 if lv < 2 else 5, "bark"))
        if lv >= 2: tips.extend([(pts[i], nrm(pts[i] - pts[i - 1])) for i in (4, 7)]); return
        for i in range(3 if lv else 9): t = r.uniform(.35, 1) if lv else r.uniform(.30, 1); q = np.array(pts)[int(t * n)]; a = r.random() * TAU; s_ = nrm(np.array([math.cos(a), math.sin(a), .55])); grow(q, s_, L * r.uniform(.28, .42) * (1.25 - .5 * t), rad * .42, lv + 1)
    grow(np.zeros(3), np.array([.04, .02, 1.]), h, .024, 0); return J(P_, .1, .2, 0, L=9), tips
def fbm_(x, y, seed=11):
    """value noise, three octaves, features about a metre and down"""
    g = np.random.default_rng(seed).random((64, 64)); out = 0
    for o, a in ((3.1, .5), (7.7, .3), (19., .2)): X, Y = x * o + 20.3, y * o + 31.7; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); s, t = X - i, Y - j; s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t); q = lambda a_, b_: g[a_ % 64, b_ % 64]; out = out + a * (q(i, j) * (1 - s) * (1 - t) + q(i + 1, j) * s * (1 - t) + q(i, j + 1) * (1 - s) * t + q(i + 1, j + 1) * s * t)
    return out
def leafy(name, i, at, yaw=0, k=1., R=None, budget=None): m = ph(name, i, (0, 0, 0), 0, 1., None, budget); m.mat[:] = MAT["leafm"]; return m.xf(R, (0, 0, 0), k).xf(rot(Z_, yaw), at)
def hall(S):
    r = S.rng; z = "hall"; N, SO, W, E = -2.5, -15.0, 2.4, 22.4
    # ---- machine bay
    L1 = lathe_machine(); S.put(z, L1, (5.25, -12.15, 0), PI / 2); S.put(z, L1, (5.25, -9.35, 0), PI / 2); S.dec(z, "p_think", (W, -12.45, 2.35), "W", w=1.2) if False else S.dec(z, "p_think", (W, -6.4 + 1.0, 2.45), "W", w=1.6)
    for x, y in ((7.35, -8.75), (7.35, -10.05), (6.85, -8.75), (6.85, -10.05)): S.prop(z, C(.012, .06, "steelk", x, y, 0)); S.prop(z, B(.09, .09, .006, "iron", x, y, .003))
    S.dec(z, "oil", (7.1, -9.4, .003), "F", w=1.9, ro=.4); S.dec(z, "p_bay2", (6.2, -13.5 + .6, .002), "F") if False else None; S.put(z, tint(B(.55, 1.5, .10, "timber", 0, 0, .05, .005), .6, .5, 0, .4), (6.25, -12.15, 0), 0, False); S.put(z, tint(B(.55, 1.5, .10, "timber", 0, 0, .05, .005), .6, .5, 0, .4), (6.25, -9.35, 0), .06, False)
    for x, y in ((5.4, -12.2), (5.35, -9.4)): S.dec(z, "oil2", (x + .6, y, .0025), "F", w=1.2, ro=r.random() * 6); S.dec(z, "oil", (x + .3, y - .7, .0022), "F", w=1.1, ro=r.random() * 6)
    S.put(z, ph("old_drill_press"), (3.0, -14.45, .86), PI + .0, False); S.put(z, ph("metal_stool_01"), (4.1, -13.75, 0), .4); S.put(z, ph("wooden_stool_01"), (5.0 + .2, -13.95, 0), .4) if False else None
    for x, L in ((3.75, 2.3), (6.15, 2.2)): S.put(z, workbench(L), (x, SO + .46, 0), PI)
    vb = ph("bench_vice_01", [0, 1, 2, 3], center=False); S.put(z, vb, (4.6, -14.28, .86), PI, False, k=1.); S.put(z, vb, (6.9, -14.28, .86), PI, False, k=1.)
    S.put(z, J(motor(.10, .28, "gmach")), (5.55, -14.55, .86), .4, False); S.put(z, ph("metal_toolbox"), (6.3, -14.62, .86), .15, False); S.put(z, J([q for q in flange(.12, "gmach")] + [C(.07, .10, "gmach", 0, 0, -.08)]), (4.05, -14.62, .95), 0, False); S.put(z, ph("vintage_oil_lamp"), (7.1, -14.72, .86), 0, False)
    for n, x, y, a in (("pipe_wrench", 3.95, -14.35, .4), ("adjustable_wrench", 5.15, -14.33, 2.3), ("cross_pein_hammer", 5.85, -14.38, 1.2), ("rusted_hacksaw", 6.45, -14.32, 3.3), ("combination_wrench", 5.3, -14.42, 1.1), ("measuring_tape_01", 6.62, -14.5, .4), ("oil_tin", 5.0, -14.72, 0), ("lubricant_spray", 5.12, -14.74, 0), ("small_oil_can_01", 4.86, -14.70, 1)): S.put(z, ph(n), (x, y, .862), a, False)
    S.dec(z, "blue1", (4.35, -14.6, .863), "F", ro=PI + .2, w=.55, curl=.03) if False else None
    # fitters' bench under the gallery, with the shadow board
    S.put(z, workbench(2.4), (W + .44, -5.35, 0), PI / 2); S.put(z, J([B(1.68, .02, .88, "osb", 0, 0, 0, .002)]), (W + .012, -5.35, 1.55), PI / 2, False); S.dec(z, "shadow", (W + .024, -5.35, 1.55), "W"); sb = lambda u, v: (W + .035, -5.35 - .8 + u, 1.55 + .407 - v)
    for n, u, v, R_ in (("combination_wrench", .285, .20, 1), ("adjustable_wrench", .10, .22, 1), ("cross_pein_hammer", .87, .23, 1), ("screwdriver", .19, .58, 1), ("screwdriver", .35, .58, 1), ("pliers", .82, .60, 1)): m = ph(n); lo, hi = m.v.min(0), m.v.max(0); ax = int(np.argmax(hi - lo)); R0 = np.eye(3) if ax == 1 else rot(Z_, PI / 2); m = m.xf(R0); m.v -= (m.v.min(0) + m.v.max(0)) / 2; S.put(z, m.xf(rot(Z_, PI / 2) @ rot(X_, PI / 2)), sb(u, v), 0, False)
    S.put(z, vb, (W + .70, -6.2, .86), PI / 2, False); S.put(z, ph("vintage_hand_drill"), (W + .45, -4.7, .862), 1., False); S.put(z, ph("brass_blowtorch"), (W + .3, -5.6, .862), .3, False); S.put(z, ph("metal_stool_01"), (W + 1.1, -5.0, 0), .2) if False else None; S.put(z, ph("tool_cart"), (W + .62, -7.0, 0), PI / 2); S.put(z, ph("boombox" if False else "metal_toolbox"), (W + .40, -4.35, .862), 1.4, False)
    # ---- name on the wall, notices, tools along the north wall
    S.dec(z, "p_name", (14.3, N, 2.62), "N", w=4.9); S.dec(z, "p_est", (14.3, N, 1.98), "N", w=3.2); S.dec(z, "s_ear", (8.45, N, 1.75), "N"); S.dec(z, "p_bay1", (8.4, N, 2.55), "N", w=.55); S.dec(z, "g25", (13.8, N, .98), "N", w=4.0); S.dec(z, "t_raver", (17.05, N, 1.25), "N", w=1.0)
    S.put(z, ph("portable_welding_cart"), (11.65, N - .48, 0), .2); S.put(z, ph("propane_tank"), (12.55, N - .28, 0), 1.); S.put(z, ph("ladder_sectioned_01", [0]), (17.35, N - .42, 0), PI, True, R=rot(X_, -.14)); S.put(z, ph("garden_hose_wall_mounted_01"), (16.4, N - .02, 1.25), 0, False); S.put(z, ph("Barrel_01"), (15.4, N - .42, 0), .4); S.put(z, ph("Barrel_02"), (16.05, N - .40, 0), 2.); S.put(z, ph("barrel_03"), (15.7, N - .98, 0), 1.); S.dec(z, "oil2", (15.8, N - 1.1, .003), "F", w=1.6)
    S.put(z, ph("korean_fire_extinguisher_01"), (8.62, N - .16, 0), .3); S.put(z, ph("sledgehammer_01"), (13.1, N - .14, .02), .0, False, R=rot(X_, -.16) @ (rot(Y_, PI / 2) if False else np.eye(3)))
    # ---- test tank: kerb, water, chain, rig, and pump 40112 still on the hook
    x0, y0, x1, y1 = PIT = shell.PIT; k = dict(mask=(.5, .4, .2, .6)); c = .12
    for a, b, q in (((x0 - c, y0), (x1 + c, y0), -1), ((x0 - c, y1), (x1 + c, y1), 1)): S.prop(z, bar((a[0], a[1] + q * c / 2, .03), (b[0], b[1] + q * c / 2, .03), c, .06, "yellow_p", .006, **k))
    for x, q in ((x0, -1), (x1, 1)): S.prop(z, bar((x + q * c / 2, y0, .03), (x + q * c / 2, y1, .03), c, .06, "yellow_p", .006, **k))
    dep = -2.6
    for o_, u, w in (((x0, y1, 0), (1, 0, 0), x1 - x0), ((x1, y0, 0), (-1, 0, 0), x1 - x0), ((x0, y0, 0), (0, 1, 0), y1 - y0), ((x1, y1, 0), (0, -1, 0), y1 - y0)):
        u = np.array(u, float); n = np.cross(u, Z_); V = np.array([np.array(o_) + u * w * a + np.array([0, 0, dep * b]) for b in np.linspace(0, 1, 6) for a in np.linspace(0, 1, 8)]); f = grid(8, 6); m = M(V, f, np.tile(n, (len(V), 1)), "conc", mask=(.7, .8, .6, .2)); nn = np.cross(V[f[0, 1]] - V[f[0, 0]], V[f[0, 2]] - V[f[0, 0]]); m.f = m.f if nn @ n > 0 else m.f[:, ::-1]; S.prop(z, m)
    S.water = [x0, y0, x1, y1, -.035]
    posts = [(x0 - .30, y) for y in np.linspace(y0 - .3, y1 + .3, 4)] + [(x, y1 + .30) for x in np.linspace(x0 + .8, x1 + .3, 4)] + [(x, y0 - .30) for x in np.linspace(x0 + .8, x1 + .3, 4)]
    for x, y in posts: S.put(z, J([C(.022, .95, "yellow_p", 0, 0, 0, None, 12), C(.055, .012, "iron", 0, 0, 0), lathe([(0, 0), (.028, .005), (.03, .02), (0, .035)], 12, "yellow_p").xf(None, (0, 0, .94))]), (x, y, 0), 0, False)
    def chain(a, b, sag): t = np.linspace(0, 1, 26); a, b = np.array(a), np.array(b); q = a + np.outer(t, b - a); q[:, 2] -= sag * 4 * t * (1 - t); d = nrm(b - a); S.prop(z, *[tube(np.array([(math.cos(u) * .020, math.sin(u) * .011, 0) for u in np.linspace(0, TAU, 9)]), .0032, 5, "steelk", cap=False).xf(basis(d, nrm(np.cross(Z_, d)), Z_) @ rot(X_, (i % 2) * PI / 2 + .3), p) for i, p in enumerate(q)])
    P4 = lambda l: [chain((*a, h), (*b, h), .10) for a, b in zip(l[:-1], l[1:]) for h in (.88,)]; P4(posts[:4]); P4([posts[3]] + posts[4:8]); P4([posts[0]] + posts[8:11]) if True else None
    S.box(x0 - .36, y0 - .36, x0 - .24, y1 + .36, .95); S.box(x0 - .36, y1 + .24, x1 + .36, y1 + .36, .95); S.box(x0 - .36, y0 - .36, x1 + .36, y0 - .24, .95); S.dec(z, "s_deep", (15.3, y1 + .335, .62), "S", w=.62, lift=.001); S.prop(z, B(.66, .008, .17, "red_p", 15.3, y1 + .328, .62)); S.dec(z, "s_deep", (15.0, y0 - .335, .62), "N", w=.62, lift=.001); S.prop(z, B(.66, .008, .17, "red_p", 15.0, y0 - .328, .62))
    # rig: suction from the tank, header, gauges, panel
    rx = x1 + .95; S.put(z, pump("blue_mach", "gmach"), (rx, -8.95, .12), PI / 2 + PI, True); S.put(z, tint(B(.7, 1.6, .12, "slab", 0, 0, .06, .008), .6, .5, 0, .3), (rx, -8.95, 0), 0)
    R1 = lambda P_, rr=.055, m="gmach": S.prop(z, pipe(P_, rr, m, 16, .16, 8, mask=(.4, .35, 0, .5)))
    R1([(x1 - .35, -8.42, -1.2), (x1 - .35, -8.42, .48), (rx, -8.42, .48)]); R1([(rx + .19, -8.55, .78), (rx + .19, -8.55, 1.62), (rx + .19, -7.35, 1.62), (rx + .19, -7.35, .55), (x1 - .5, -7.35 - .35, .55), (x1 - .5, -7.35 - .35, -.8)]); R1([(rx + .19, -9.9, 1.62), (rx + .19, -8.5, 1.62)]); R1([(rx + .19, -9.9, 1.62), (rx + .19, -9.9, 0.)], .055)
    for y in (-9.9, -7.35): S.prop(z, B(.24, .24, .02, "gmach", rx + .19, y, .01)); 
    q, wh = valve(.055); S.put(z, J(q), (rx + .19, -8.0, 1.62), 0, False); S.mover("valve", J([wh], .3, .2, .4), (rx + .19, -8.0, 1.62 + .165), z, angle=0, k="valve", spin=1); S.put(z, J(q + [wh.xf(None, (0, 0, .165))]), (rx + .19, -9.35, 1.62), .4, False)
    for i, y in enumerate((-8.75, -9.05, -9.62)): S.prop(z, tube([(rx + .19, y, 1.62), (rx + .19, y, 1.80)], .009, 8, "brass")); S.put(z, gauge(.05), (rx + .19, y, 1.87), PI / 2 + PI, False); S.dec(z, "gauge", (rx + .19 - .0135, y, 1.87), "E", ro=.0, lift=.0)
    S.put(z, J([B(.8, .3, 1.35, "cab_grey", 0, 0, .675, .01), B(.8, .02, .45, "cab_grey", 0, -.16, 1.1, .005)] + [C(.02, .025, m, -.28 + i * .11, -.17, 1.0, "y").xf(None, (0, -.012, 0)) for i, m in enumerate(("red_p", "gmach", "yellow_p", "bake_black", "red_p", "gmach"))]), (rx + .85, -9.3, 0), -PI / 2); [S.put(z, gauge(.055), (rx + .85 - .17, -9.3 + y, 1.2), -PI / 2, False) or S.dec(z, "gauge", (rx + .85 - .185, -9.3 + y, 1.2), "E", w=.10, lift=.0) for y in (-.24, 0, .24)]; S.dec(z, "form2", (rx + .85 - .152, -9.12, .72), "E", ro=.1)
    # crane bridge, winch, hook, pump 40112
    bx = 15.35; [S.prop(z, ibeam((bx + s_ * .42, -14.48, 4.95), (bx + s_ * .42, -3.02, 4.95), .18, .40, "crane_y", L=.7, mask=(.35, .35, 0, .5))) for s_ in (-1, 1)]
    for y in (-3.02, -14.48): S.prop(z, B(1.7, .22, .28, "crane_y", bx, y, 4.83, .01, 2), *[C(.10, .07, "iron", bx + s_ * .62, y - .035, 4.80, "y", 20) for s_ in (-1, 1)])
    S.dec(z, "s_swl", (bx - .512, -10.9, 4.95), "E", w=1.2, lift=.002); wn = ph("overhead_crane", [1]); wn.v -= [0, 0, wn.v[:, 2].max()]; S.wz = wn.v[:, 2].min(); S.prop(z, wn.xf(rot(Z_, PI / 2), (bx, -8.6, 5.42), .62))
    hz = 5.42 + S.wz * .62; S.put(z, pump("blue_mach", "gmach"), (bx, -8.6, hz - 1.10), .5, False); [S.prop(z, tube([(bx, -8.6, hz + .06), (bx + math.cos(.5) * dx - math.sin(.5) * dy, -8.6 + math.sin(.5) * dx + math.cos(.5) * dy, hz - 1.0)], .009, 7, "steelk")) for dx in (-.5, .55) for dy in (-.19, .19)]; S.dec(z, "p_last", (bx - .1, -8.95, hz - .95), "N") if False else None; S.hook = hz
    S.put(z, pendant(3.2), (13.2, -10.35, 1.25), .3, False); S.item("pendant", (13.2, -10.35, 1.25), .16)
    # ---- racking and finished work by the dock
    for y in (-13.55, -11.0):
        S.put(z, racking(2.4, .8, 2.7), (E - .50, y, 0), -PI / 2)
        for j, l in enumerate((.205, 1.085, 1.985)):
            for q in np.arange(-.85, .9, .55):
                t = r.random()
                if t < .3: S.put(z, carton(.46, .5, r.uniform(.25, .45), bool(r.random() < .3)), (E - .52, y + q, l), PI / 2 + r.normal() * .08, False)
                elif t < .5 and j < 2: S.put(z, J(motor(.13, .34, ("blue_mach", "gmach")[r.integers(2)])), (E - .45, y + q - .1, l), PI / 2, False)
                elif t < .62: S.put(z, ph("metal_jerrycan"), (E - .55, y + q, l), r.random() * 6, False)
                elif t < .72: S.put(z, ph("wooden_crate_02", [0]), (E - .52, y + q, l), 0, False, k=.75)
    S.put(z, pallet(), (20.35, -13.9, 0), .1); S.put(z, crate(1.15, .75, .8), (20.35, -13.9, .145), .1); S.put(z, crate(.95, .65, .6), (20.4, -13.85, 1.0), .35); S.put(z, pallet(), (20.2, -12.35, 0), -.15); S.put(z, crate(1.15, .75, .8, False), (20.2, -12.35, .145), -.15); c_, s_ = math.cos(.1), math.sin(.1); S.dec(z, "p_crate", (20.35 + .4 * s_, -13.9 + .397, .55), "S", u=(-c_, -s_, 0), v=Z_, lift=.03) if False else None
    S.put(z, pallet(), (13.4, -13.7, 0), .2); S.put(z, pump(), (13.4, -13.7, .145), .2, False); S.put(z, pallet(), (15.1, -13.9, 0), -.1); S.put(z, pump("gmach", "blue_mach"), (15.1, -13.9, .145), -.1, False); S.dec(z, "form1", (13.55, -13.94, .62), "N", lift=.0, ro=.1) if False else None
    S.put(z, ph("industrial_storage_cart"), (12.2, -5.3, 0), .35); S.put(z, ph("wooden_crate_01"), (12.0, -5.15, .27), .4, False) if False else None
    for i, (x, y, w) in enumerate(((13.4, -13.7, .7),)): pass
    S.dec(z, "s_goods", (18.1, SO, 3.95 + .15), "S", w=.9); S.dec(z, "p_bay3", (15.95 + .2, SO, 2.6), "S", w=.5); S.dec(z, "p_bay2", (12.5, SO, 2.6), "S", w=.5)
    # shutter chain; hand lamp cable
    S.box(16.2, -15, 16.36, -14.7, 9)
    cx, cy = 19.98, -14.62; S.prop(z, *[tube(np.array([(math.cos(u) * .016, 0, math.sin(u) * .022) for u in np.linspace(0, TAU, 9)]), .003, 5, "steelk", cap=False).xf(rot(Z_, (i % 2) * PI / 2), (cx, cy + s_ * .05, 1.0 + i * .036)) for i in range(78) for s_ in (-1, 1)]); S.item("shutter", (cx, cy, 1.35), .22); S.dec(z, "g30", (18.1, -14.9, 0), "S") if False else None
    # ---- floor paint
    for a, b in (((9.05, -3.0), (9.05, -11.2)), ((10.95, -3.0), (10.95, -7.0)), ((10.95, -8.4), (10.95, -11.4)), ((11.2, -7.0), (13.0, -7.0)), ((16.4, -10.9), (16.4, -14.6)), ((19.8, -11.6), (19.8, -14.6))):
        a, b = np.array(a), np.array(b); L = np.linalg.norm(b - a); n = max(1, round(L)); [S.dec(z, "line", (*(a + (b - a) * (i + .5) / n), .0015), "F", u=(*(b - a), 0), v=np.cross(Z_, (*(b - a), 0)), w=L / n, L=.5) for i in range(n)]
    [S.dec(z, "hatch", (17.3 + i * 1.6, -14.35, .0014), "F", L=.5) for i in (0, 1)]; [S.dec(z, "tyre", (17.2 + s_ * .9, -11.5 - i * 1.7, .0018), "F", ro=.04, w=.36) for s_ in (0, 1.6) for i in range(2)]
    for x, y, n in ((11.9, -9.2, "crack"), (7.9, -6.0, "crack"), (18.8, -8.0, "crack")): S.dec(z, n, (x, y, .0012), "F", ro=r.random() * 6, L=.5)
    for x, y in ((12.4, -10.6), (17.4, -5.6), (7.4, -6.6), (12.4, -4.6), (17.4, -12.8)): S.dec(z, "dropping", (x + r.normal() * .2, y, .003), "F", ro=r.random() * 6)
    for x in (4.2, 6.6, 10.3, 14.2): S.dec(z, "streak", (x + .1, SO, 1.42), "S", w=1.0); 
    for y in (-4.6, -6.7, -10.2, -12.6): S.dec(z, "streak", (E, y, 2.55), "E", w=1.1)
    # ---- under the open roof: what grows if you wait long enough
    hx, hy = 10.0, -13.05; tr, tips = sapling(r); S.prop(z, tr.xf(None, (hx + .15, hy - .1, .02)))
    for p, d in tips: a = r.random() * TAU; e = nrm(d + r.normal(size=3) * .5); x_ = nrm(np.cross(e, (0, 0, 1.01))); S.leaf.append((z, leafy("shrub_03", int(r.integers(4)), (0, 0, 0), a, r.uniform(.40, .72), budget=420).xf(basis(x_, np.cross(e, x_), e), p + np.array([hx + .15, hy - .1, .02]))))
    moundz = lambda x, y: .11 * math.exp(-((x - hx) ** 2 / 1.1 + (y - hy) ** 2 / .8))
    n = 110; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n)); rr = np.random.default_rng(4); f = sum(np.sin(u * rr.uniform(3, 14) + v * rr.uniform(-12, 12) + rr.random() * 6) for _ in range(9)) / 9; h = np.exp(-(u ** 2 + v ** 2) * 2.2) * .13 * (1 + .5 * f) - .018; h += .020 * (fbm_(u * 1.9, v * 1.65) - .5) + .035 * (fbm_(u * .8 + 7, v * .7) - .5) * np.exp(-(u ** 2 + v ** 2)); X = np.c_[(hx + u * 1.9).ravel(), (hy + v * 1.65).ravel(), h.ravel()]; k_ = np.clip(1 - h.ravel() / .035, 0, 1); k2 = fbm_(u * 2.6 + 3, v * 2.6).ravel(); S.prop(z, M(X, grid(n, n), None, "moss", mask=np.c_[np.clip(.15 + .9 * k_ + .8 * (k2 - .5), 0, 1), np.clip(.9 * k_ + .5 * (k2 - .4), 0, 1), .1 + .5 * k_, 0 * k_], rnd=(.4, .5, .6)))
    P_ = lambda s_=1.: (hx + r.normal() * .62 * s_, hy + r.normal() * .55 * s_)
    for i in range(7): x, y = P_(.9); S.leaf.append((z, leafy("fern_02", int(r.choice([0, 1, 2, 3])), (x, y, moundz(x, y)), r.random() * 6, r.uniform(.8, 1.25))))
    for i in range(46): x, y = P_(1.25); S.leaf.append((z, leafy("grass_medium_02", int(r.integers(5)), (x, y, max(0, moundz(x, y) - .02)), r.random() * 6, r.uniform(.6, 1.1)))) if i % 2 else S.leaf.append((z, leafy("weed_plant_02", int(r.integers(5)), (x, y, max(0, moundz(x, y) - .01)), r.random() * 6, r.uniform(.8, 1.3))))
    for i in range(6): x, y = P_(1.); S.leaf.append((z, leafy("nettle_plant", int(r.choice([0, 1, 4, 5])), (x, y, moundz(x, y)), r.random() * 6, r.uniform(1.8, 2.6))))
    S.prop(z, *[m.xf(None, (hx + dx, hy + dy, 0)) for dx, dy, n in ((-.9, .5, 16), (.8, -.6, 18), (.2, .9, 12)) for m in rubble(r, n, .45, .11, ("roofsheet", "slab", "brick"))]); S.prop(z, *[m.xf(None, (hx + .9, hy + .7, 0)) for m in bricks(r, 7, .4)])
    for i in range(7): w, l = r.uniform(.3, .9), r.uniform(.4, 1.1); n = 24; u, v = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(-.5, .5, 3)); X = np.c_[(u * w).ravel(), (v * l).ravel(), (.018 * np.sin(u * w * TAU / .146)).ravel()]; s_ = M(X, grid(n, 3), None, "roofsheet", rnd=r.random(3), mask=(.5, .4, .1, .2)); s_ = join([s_, M(X - [0, 0, .006], grid(n, 3)[:, ::-1], None, "roofsheet", rnd=r.random(3), mask=(.5, .4, .1, .2))]); S.prop(z, s_.xf(euler(r.normal() * .16, r.normal() * .16, r.random() * 6), (*P_(1.7), .06 + .08 * r.random())))
    # leaves blown in through the dock and the hole
    for i in range(420): q = r.random(); x, y = (hx + r.normal() * 1.6, hy + r.normal() * 1.0) if q < .5 else (18.1 + r.normal() * 1.4, -14.6 + abs(r.normal()) * 1.3) if q < .85 else (r.uniform(3, 22), -14.85 + abs(r.normal()) * .25); S.leafs.append((x, min(y, -2.7), .004 + .012 * r.random(), r.random() * 6, r.normal() * .25, r.normal() * .25, r.uniform(.6, 1.2)))
    # ---- the people who came after: a corner by the east wall
    S.dec(z, "g08", (E, -5.35, 1.72), "E", w=4.3); S.dec(z, "t_hype", (E, -8.35, 1.6), "E", w=1.5); S.dec(z, "t_kaos", (E, -9.5, 1.5), "E", w=1.0); S.dec(z, "soot", (20.95, N, 1.15), "N", w=1.7, op=.75); S.dec(z, "t_beaut", (18.75, N, 1.55), "N", w=.95); S.dec(z, "t_ru16", (20.0, N, 1.95), "N", w=.8)
    S.put(z, ph("sofa_02"), (20.35, -5.55, 0), PI - .12); S.put(z, blanket(.75, .62, "cloth", 5, .05), (19.95, -5.5, .44), .2, False); S.put(z, ph("throw_pillows_01", 0), (20.85, -5.62, .46), 2.8, False); S.put(z, ph("barrel_stove"), (20.95, -3.25, 0), 0, True); S.stove = (20.95, -3.25)
    S.put(z, pallet(), (18.55, -3.35, 0), PI / 2 + .05, False); S.put(z, pallet(), (18.55 - .82, -3.35, 0), PI / 2 + .02, False); S.put(z, mattress(), (18.15, -3.5, .148), .06); S.put(z, blanket(1.0, 1.15, "cloth_b", 7, .09), (18.18, -3.95, .275), .1, False); S.put(z, ph("throw_pillows_01", 1), (18.1, -2.82, .29), .3, False)
    S.put(z, ph("plastic_crate_03"), (19.35, -4.55, 0), .15); S.put(z, tint(B(.62, .5, .018, "osb", 0, 0, .009, .002), .5, .5, 0, .2), (19.35, -4.55, .335), .3, False); S.put(z, ph("boombox"), (21.75, -5.05, .335), -PI / 2 - .25, False); S.put(z, ph("plastic_crate_01"), (21.75, -5.05, 0), .1); S.item("boombox", (21.62, -5.05, .5), .22); S.item("stove", (20.95, -3.45, .55), .25)
    tz = .353
    for (x, y), m in zip(((19.2, -4.45), (19.45, -4.62), (19.52, -4.48)), (candle(.05), candle(.10), candle(.075, .028))): S.put(z, m, (x, y, tz), 0, False)
    S.put(z, bottle(), (19.28, -4.68, tz), 0, False); S.put(z, mug("enamel"), (19.15, -4.62, tz), 1., False); S.put(z, ph("russian_food_cans_01", 1), (19.36, -4.40, tz), 0, False, k=1.8)
    [S.put(z, bottle(k_, h_), (x, y, 0), 0, False) for x, y, k_, h_ in ((21.3, -6.15, "glass_green", .23), (21.42, -6.22, "glass_green", .23), (21.36, -6.05, "glasswin", .27), (17.35, -2.75, "glass_green", .23))]; S.small(z, bottle().xf(rot(X_, PI / 2) @ np.eye(3), (19.0, -5.4, .031))); S.put(z, ph("plastic_crate_02"), (17.15, -4.2, 0), .5); [S.put(z, spray(c_), (17.15 + dx, -4.2 + dy, .03), 0, False) for dx, dy, c_ in ((.05, .06, "red_p"), (-.06, .02, "blue_p"), (.01, -.07, "yellow_p"))]; [S.small(z, spray(c_).xf(rot(X_, PI / 2) if True else None, (0, 0, 0)).xf(rot(Z_, a), (x, y, .033))) for x, y, a, c_ in ((21.9, -3.9, 1., "blue_p"), (21.7, -7.0, 2.4, "white_p"), (22.0, -6.6, .4, "red_p"), (21.5, -8.6, 1.9, "yellow_p"))]
    S.dec(z, "paper2", (19.7, -3.9, .004), "F", ro=.6, curl=.03); S.put(z, tint(B(1.2, .8, .006, "cardboard", 0, 0, .004), .5, .6), (19.9, -4.4, 0), .5, False); S.put(z, ph("dry_branches_medium_01", [2]), (21.75, -3.05, 0), .3, False); S.put(z, ph("wooden_crate_02", [0]), (22.0, -2.95, 0), 1.5) if False else None
    S.prop(z, vent_pipe([(20.95, -3.02, .92), (20.95, -3.02, 3.85), (20.95, -2.3, 3.95)], .06, "rust")); S.small(z, *[m.xf(None, (20.95, -3.85, 0)) for m in rubble(r, 10, .22, .03, ("ash", "iron"))])
    # corners: buckets, tins, bags, spade, tyres
    S.put(z, ph("cement_bag"), (3.0, -7.95 + .3 - .6, 0), .1) if False else None; S.put(z, ph("cement_bag"), (11.5, -14.5, 0), .1); S.put(z, ph("cement_bag"), (11.52, -14.48, .14), -.15, False); S.put(z, ph("rusted_spade_01"), (12.3, -14.84, 0), 0, False, R=rot(X_, .12)) if True else None; S.put(z, bucket("galv"), (8.3, -14.45, 0), 1.); S.put(z, ph("plastic_jerrycan"), (7.75, -14.6, 0), .3); S.put(z, ph("wooden_bucket_01"), (9.4 - .8, -11.4, 0), 0) if False else None; S.put(z, ph("old_tyre"), (20.9, -7.6, 0), .3); S.put(z, ph("old_tyre"), (20.95, -7.55, .19), 1.3, False)
    S.put(z, tint(B(2.4, .02, 1.2, "osb", 0, 0, .6, .002), .5, .5, 0, .2), (3.0 + 4.9, -13.2, 0), PI / 2, True, R=rot(X_, -.18)) if False else None
    for x, y, n, s_ in ((3.2, -8.0, 14, .3), (12.0, -11.8, 16, .5), (21.6, -9.0, 14, .4), (8.2, -4.4, 12, .4), (16.2, -5.2, 10, .5)): S.small(z, *[m.xf(None, (x, y, 0)) for m in rubble(r, n, s_, .05)])
    [S.small(z, paperball(r).xf(None, (r.uniform(3, 21), r.uniform(-12, -4), 0))) for _ in range(14)]; [S.dec(z, ("form0", "paper2", "form1", "rota")[i % 4], (r.uniform(4, 21), r.uniform(-14, -3.4), .004), "F", ro=r.random() * 6, curl=.02, small=True) for i in range(16)]
    # services: conduit, cable tray, downpipes, hanging lamps
    for y in (-7.9,): S.prop(z, bar((2.42, y, 4.98), (22.3, y, 4.98), .30, .02, "galv", .002, L=.8, mask=(.6, .4, 0, .4)), *[bar((2.42, y + s_ * .15, 5.0), (22.3, y + s_ * .15, 5.0), .006, .06, "galv", .001, L=.8, mask=(.6, .4, 0, .4)) for s_ in (-1, 1)], *[tube(spline([(2.45 + i, y + .10 * math.sin(i * 1.7 + j), 5.0 + .012 * j) for i in range(0, 21, 2)], 40), .011, 6, "rubber") for j in range(3)])
    for x, y0_ in ((8.75, N + 0), (11.15, N + 0)): S.prop(z, pipe([(x, y0_ - .03, 0.1), (x, y0_ - .03, 5.2)], .014, "galv", 8, .05, mask=(.4, .3, 0, .4))); S.prop(z, B(.09, .05, .12, "bake_black", x, y0_ - .04, 1.35, .006))
    S.item("lights", (8.75, N - .07, 1.35), .12)
    for i, (x, y) in enumerate(((4.9, -5.6), (4.9, -11.8), (9.9, -5.6), (14.9 - 1.6, -12.4), (12.5, -5.8), (19.9, -5.4), (19.9, -11.6))):
        tz = 4.35; lm = ph("hanging_industrial_lamp", raw=True); lm.v -= [*(lm.v[:, :2].max(0) + lm.v[:, :2].min(0)) / 2, lm.v[:, 2].min()]; hh = lm.v[:, 2].max(); tilt = rot(X_, .5) if i == 3 else None; S.prop(z, (lm.xf(tilt) if tilt is not None else lm).xf(None, (x, y, tz))); S.prop(z, tube([(x, y, tz + hh * .98), (x, y, min(roof_(y) - .15, 6.9))], .006, 6, "steelk"))
        if i != 3: S.lamps.append(dict(tubes=[lathe([(0, 0), (.045, .015), (.06, .06), (.045, .12), (0, .14)], 16, "tube_off").xf(None, (x, y, tz + .04))], g=1, c=(1., .86, .62), e=1150, name=f"bay{i}"))
from plan import roofz as roof_
def spray(m): return J([C(.0325, .16, m, 0, 0, 0, None, 20, .004), lathe([(.031, .16), (.026, .172), (.012, .178), (.012, .186), (0, .186)], 20, "steelk", sharp=()), C(.011, .018, "white_p", 0, 0, .186, None, 12)], .4, .2, .3)
def yard(S):
    r = S.rng; z = "yard"; F = -.06; N = -15.3
    S.put(z, ph("covered_car"), (7.1, -19.2, F), .12); S.put(z, skip(), (13.4, -16.75, F), .06); S.dec(z, "p_front", (18.1, N, 4.42), "N", w=4.15); S.dec(z, "s_gate", (14.6, -24.86, 1.45), "S", w=1.3) if False else None
    for m in rubble(r, 60, .8, .22, ("brick", "slab", "roofsheet", "timber")): S.prop(z, m.xf(None, (13.4, -16.75, F + .62 + .22 * r.random())))
    [S.prop(z, tint(B(r.uniform(.8, 1.9), .12, .03, "timber", 0, 0, 0), .4, .4).xf(euler(r.normal() * .3, r.normal() * .35, r.random() * 6), (13.4 + r.normal() * .4, -16.75 + r.normal() * .15, F + 1.05 + r.random() * .15))) for _ in range(9)]
    for x, y, h, a in ((10.4, -16.1, 0, .2), (10.45, -16.12, .19, 1.), (10.38, -16.08, .38, 2.), (11.2, -16.4, 0, .5)): S.put(z, ph("old_tyre"), (x, y, F + h), a, h == 0)
    for i in range(5): S.put(z, pallet(), (21.3 + r.normal() * .02, -17.0 + r.normal() * .02, F + i * .146), PI / 2 + r.normal() * .05, i == 4)
    S.put(z, ph("metal_trash_can", [2, 0, 3]), (15.3, -15.75, F), .4); S.put(z, ph("exterior_aircon_unit", 1), (11.0 + 1.5, N - .22, 2.95 + .3), 0, False) if False else None
    # gate and fence at the street side
    fy = -24.9
    for x in np.arange(5.4, 22, 1.92):
        if 13.2 < x < 16.9: continue
        m = ph("modular_chainlink_fence", 12); m.mat[:] = MAT["leafm"]; S.leaf.append((z, m.xf(None, (x, fy, F)))); S.put(z, ph("modular_chainlink_fence", 16), (x - .96, fy, F), 0, False)
    for s_, x in ((-1, 13.55), (1, 16.6)): S.put(z, J([tube(bend([(0, 0, .12), (0, 0, 2.0), (s_ * -1.48, 0, 2.0), (s_ * -1.48, 0, .12), (0, 0, .12)], .08), .024, 10, "gmach")] + [tube([(0, 0, 1.05), (s_ * -1.48, 0, 1.05)], .018, 8, "gmach")] + [tube([(s_ * -.148 * i, 0, .12), (s_ * -.148 * i, 0, 2.0)], .009, 6, "gmach") for i in range(1, 10)]), (x, fy, F), 0, False); S.put(z, J([B(.12, .12, 2.25, "gmach", 0, 0, 1.12, .006), B(.15, .15, .03, "gmach", 0, 0, 2.27, .005)]), (x - s_ * .08 * -1, fy, F), 0)
    S.prop(z, B(1.3 + .06, .012, .30, "gmach", 15.07 - .75, fy + .035, 1.35)); S.dec(z, "s_gate", (15.07 - .75, fy + .042, 1.35), "S", w=1.3); S.box(4.4, fy - .5, 22.4, fy + .08, 3)
    [S.put(z, ph("concrete_road_barrier"), (x, y, F), a) for x, y, a in ((14.2, -23.9, .05), (16.4, -24.0, -.12))]; S.put(z, ph("water_manhole_cover"), (12.0, -21.4, F - .015), .3, False)
    # sign writing, tags
    S.dec(z, "g17", (4.4, -19.6, 1.35), "W", w=4.4); S.dec(z, "g27", (22.4, -21.2, 1.4), "E", w=4.3); S.dec(z, "t_hobo", (22.4, -18.3, 1.5), "E", w=1.3); S.dec(z, "t_bsy", (4.4, -23.3, 1.5), "W", w=1.6); S.dec(z, "t_tusk", (9.9, N, 1.25), "N", w=1.6); S.dec(z, "streakg", (12.5, N, 3.0), "N", w=.7); S.dec(z, "streakg", (20.1, N, 2.6), "N", w=.7) if False else None
    for x in (7.5, 12.5, 20.1): S.prop(z, pipe([(x, N - .07, 5.4), (x, N - .07, .25), (x, N - .22, .1)], .05, "iron", 12, .08, mask=(.4, .5, 0, .7)), *[B(.16, .10, .05, "iron", x, N - .05, h, .004) for h in (1.0, 2.6, 4.2)])
    S.prop(z, bar((4.4, N - .11, 5.42), (22.4, N - .11, 5.42), .14, .10, "iron", .01, mask=(.4, .5, 0, .7)))
    # weeds find every joint
    pl = [("grass_medium_01", range(11)), ("grass_medium_02", range(5)), ("weed_plant_02", range(5)), ("nettle_plant", (0, 1, 4, 5))]
    for i in range(330):
        q = r.random(); x, y = (r.uniform(4.5, 22.3), N - abs(r.normal()) * .16) if q < .25 else (4.5 + abs(r.normal()) * .18, r.uniform(-24.8, -15.4)) if q < .42 else (22.3 - abs(r.normal()) * .18, r.uniform(-24.8, -15.4)) if q < .58 else (r.uniform(4.5, 22.3), fy + r.normal() * .25) if q < .80 else (7.1 + r.normal() * 1.2, -19.2 + r.choice([-1, 1]) * 2.0 + r.normal() * .3) if q < .88 else (13.4 + r.normal() * 1.4, -16.75 - .9 + r.normal() * .2)
        if 16.2 < x < 20 and y > -16.2: continue
        n, ids = pl[r.choice(4, p=[.42, .30, .14, .14])]; S.leaf.append((z, leafy(n, int(r.choice(list(ids))), (x, y, F), r.random() * 6, r.uniform(.8, 1.5) * (1.9 if n == "nettle_plant" else 1.))))
    for x, y, k in ((21.6, -23.9, 3.2), (5.2, -24.0, 2.8), (5.0, -16.2, 2.2), (21.9, -19.6, 1.8)): [S.leaf.append((z, leafy("shrub_03", int(r.integers(4)), (x + r.normal() * .22, y + r.normal() * .22, F), r.random() * 6, k * r.uniform(.8, 1.2), budget=1500))) for _ in range(5)]
    for i in range(520): q = r.random(); x, y = (4.6 + abs(r.normal()) * .5, r.uniform(-25, -15.5)) if q < .4 else (r.uniform(4.6, 22.2), N - .1 - abs(r.normal()) * .35) if q < .7 else (r.uniform(4.6, 22.2), r.uniform(-25, -15.5)); S.leafs.append((x, y, F + .004 + .012 * r.random(), r.random() * 6, r.normal() * .25, r.normal() * .25, r.uniform(.6, 1.2)))
    S.prop(z, *[m.xf(None, (9.6, -15.8, F)) for m in rubble(r, 16, .3, .10)]); S.dec(z, "oil", (18.3, -20.2, F + .003), "F", w=1.3); S.dec(z, "dropping", (18.0, -16.2, F + .003), "F")
def kicks(S):
    """light things that roll away when you walk into them"""
    def k(name, m, x, y, z=0, r=None, h=None, axis=None, **i): lo, hi = m.v.min(0), m.v.max(0); m = m.copy(); m.v -= (lo + hi) / 2; e = (hi - lo) / 2; S.kicks.append(dict(name=name, m=m, p=(x, y, z + e[2] if axis is None else z + e[0]), e=e.tolist(), axis=axis, **i))
    k("ball", ph("dirty_football"), 11.7, -6.3, ball=1, snd="ball"); k("ball2", ph("dirty_football"), 9.4, -20.8, F_, ball=1, snd="ball") if False else None
    for i, (x, y) in enumerate(((19.0, -5.9), (20.4, -4.2), (13.0, -4.7), (17.0, -15.9), (3.4, -1.55), (-.9, -6.6), (9.9, -9.4))): k(f"can{i}", can(i % 4), x, y, F_ if y < -15.3 else 0, axis=1, snd="can", yaw=i * 1.7)
    for i, (x, y) in enumerate(((18.9, -6.4), (12.3, -14.1))): k(f"bottle{i}", bottle(), x, y, axis=1, snd="glass", yaw=i * 2.)
    k("tin", ph("lubricant_spray"), 8.0, -8.2, axis=1, snd="can", yaw=.6); k("hat", hardhat(), 6.6, -7.3, snd="plastic"); k("bucket", bucket("galv"), 11.9, -10.2, snd="bucket", yaw=1.)
import plan as P
F_ = -.06
def can(i): return J([lathe([(0, .004), (.024, .004), (.026, 0), (.033, .010), (.033, .100), (.028, .113), (.0285, .116), (.026, .1155), (.025, .110), (0, .109)], 20, ("steelk", "red_p", "blue_p", "yellow_p")[i], sharp=())], .4, .3, .2)
def hardhat(): t = np.linspace(0, math.pi / 2, 9); return J([lathe([(.150 * math.cos(a) if a < 1.57 else 0, .02 + .135 * math.sin(a)) for a in t], 28, "yellow_p"), lathe([(.150 * math.cos(a) * .97 if a < 1.57 else 0, .018 + .13 * math.sin(a)) for a in t[::-1]], 28, "white_p"), lathe([(.148, .018), (.175, .010), (.178, .014), (.150, .026)], 28, "yellow_p", sharp=()), B(.035, .27, .012, "yellow_p", 0, 0, .157, .005)], .45, .3, .3)
def fallen(S):
    """loose leaves: folded along the rib, curled at the tip"""
    r = np.random.default_rng(8); q = np.array([(0, 0), (.30, .10), (.50, .30), (.42, .60), (.18, .85), (0, 1.02)]); n_ = len(q); mid = np.c_[np.zeros(n_), q[:, 1]]; O = {}
    for x, y, z, yaw, tx, ty, k in S.leafs:
        L = .062 * k; w = r.uniform(.7, 1.1); fo, cu = r.uniform(.1, .5), r.uniform(-.25, .55); V = np.vstack([np.c_[a[:, 0] * sg * w, a[:, 1], np.abs(a[:, 0]) * fo + cu * (a[:, 1] - .4) ** 2] for a, sg in ((q, 1), (mid, 1), (q, -1))]) * L; f = []
        for i in range(n_ - 1): a, b, c, d = i, i + 1, i + n_, i + n_ + 1; e, g = i + 2 * n_, i + 2 * n_ + 1; f += [(c, a, b), (c, b, d), (c, g, e), (c, d, g)]
        f = np.array([t for t in f if np.linalg.norm(np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]])) > 1e-9]); m = M(V, f, None, "leafd", rnd=(r.random(), r.random(), r.random()), mask=(.2, .1 * r.random(), 0, 0)); m = m.xf(euler(tx, ty, 0)).xf(rot((0, 0, 1), yaw), (0, 0, 0)); m.v[:, 2] -= m.v[:, 2].min(); m = m.xf(None, (x, y, z)); O.setdefault("yard+" if y < -15.2 else "hall+", []).append(m)
    for z_, ms in O.items(): S.props.setdefault(z_, []).append(join(ms))
def rooflights(S):
    """old glass-fibre sheets in the roof: they glow, they do not let you see out"""
    S.sky = []
    for x0, x1, y0, y1 in P.SKY:
        nx, ny = 26, max(3, int((y1 - y0) / .5)); x, y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); x, y = x.ravel(), y.ravel(); z = np.array([P.roofz(q) for q in y]) + .035 + .02 * np.cos(x * TAU / .146); m = M(np.c_[x, y, z], grid(nx, ny)[:, ::-1], None, "grp", rnd=(S.rng.random(), 1, .5), mask=(.6, .3, 0, 0), uv=np.c_[(x - x0) / 3, (y - y0) / 4]); S.sky.append(m)
    S.skyc = []
    for x0, x1, y0, y1, gone in P.CSKY:       # low domes of the same sheet; one has been stove in
        n = 13; x, y = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); x, y = x.ravel(), y.ravel(); f = grid(n, n)[:, ::-1]
        if gone: c = np.c_[x[f].mean(1), y[f].mean(1)] - [.55, .5]; a = np.arctan2(c[:, 1], c[:, 0]); f = f[np.hypot(*c.T) > .36 + .07 * np.sin(a * 5 + 1) + .05 * np.sin(a * 11)]
        S.skyc.append(M(np.c_[x0 + x * (x1 - x0), y0 + y * (y1 - y0), 3.235 + .16 * np.sin(np.pi * x) ** .6 * np.sin(np.pi * y) ** .6], f, None, "grp", rnd=(S.rng.random(), 1, .5), mask=(.6, .3, 0, 0), uv=np.c_[x * .4, y * .3]))
def build(only=None):
    S = Site(); d = pickle.load(open(os.environ["SITE_SRC"] + "/dec/dec.pkl", "rb")); S.at, S.sizes, S.davg = d["at"], d["size"], d["avg"]; S.leafs = []; shell.build(S)
    for f in (corridor, canteen, office, stores, switch, hall, yard, kicks): f(S)
    fallen(S); rooflights(S)
    import atlas; atlas.layout(S)
    return S
if __name__ == "__main__":
    import time, ph as PH; t = time.time(); S = build(); PH.save(); S.cells, S.nlay = PH.layout(); S.cellsrc = PH.CELLS; pickle.dump(S, open(sys.argv[1], "wb"), protocol=4); c = lambda l: sum(len(m.f) for m in l)
    print(round(time.time() - t, 1), "s", {k: c(v) for k, v in S.props.items()}, "leaf", c([m for _, m in S.leaf]), "dec", c([m for _, m in S.decs]), "dyn", {k: len(v["m"].f) for k, v in S.dyn.items()}, "layers", S.nlay, "boxes", len(S.boxes), "hook", S.hook)
