"""Puts everything in its place: the working day that stopped on 31 October 1997, and what moved in afterwards."""
import os, sys, pickle
from stuff import *
from ph import ph, CELLS, PARTS
import shell
PI = math.pi
def corridor(S):
    r = S.rng; z = "corr"; N, SO = -.15, -2.35
    # lockers either side of the washroom door; three of them open
    for x0, n, op in ((-3.85, 13, (2, 9, 12)), (2.05, 9, (1, 5))):
        body, doors = lockers(n, op); xc = x0 + n * .15; S.put(z, body, (xc, N - .235, 0))
        for i, (dx, dy, dz, d) in enumerate(doors):
            p = (xc + dx, N - .235 + dy, dz)
            if i in op: S.mover(f"locker{x0 > 0:d}{i}", d, p, z, angle=-(.5 + 1.1 * r.random()), min=-2.0, max=0, leaf=.29, k="tin"); S.dyn[f"locker{x0 > 0:d}{i}"]["dec"] = [S.dec(z, "kid" if i == 9 else "name3", (.145, .0115, 1.12), "S", get=True, u=(-1, 0, 0), v=(0, 0, 1))] if i in (9, 2) else []
            else: S.prop(z, d.xf(rot(Z_, -.02 * r.random()), p))
            if r.random() < .8: S.dec(z, f"name{(i + (x0 > 0) * 6) % 12}", (p[0] + .145, p[1] - .013, 1.66), "N", ro=r.normal() * .04) if i not in op else None
        S.dec(z, "t_" + ("once" if x0 < 0 else "reik"), (xc + .2, N - .49, 1.05), "N", w=1.0 if x0 < 0 else .8, lift=.004)
    S.put(z, ph("rubber_boots", [2, 3]), (-3.2, -.30, .12), .3, False); S.put(z, blanket(.34, .3, "cloth_b", 3, .10), (-1.0, -.38, .115), 0, False); S.put(z, carton(.36, .28, .22, False), (2.6, -.37, 1.90), .08, False); S.put(z, ph("garden_gloves_01", None), (3.4, -.36, 1.885), 1.2, False); S.put(z, ph("cardboard_box_01"), (-2.1, -.38, 1.885), .2, False, k=.8)
    S.dec(z, "s_wash", (.36, N, 1.72), "N"); S.dec(z, "s_smoke", (1.92, N, 1.55), "N", w=.24); S.dec(z, "t_ego", (5.15, N, 1.35), "N", w=.95); S.dec(z, "t_skull", (.38, N, 1.2), "N", w=.3)
    S.put(z, radiator(18), (7.05, N - .10, .0)); S.put(z, pipe([(7.75, -.24, 0.1), (7.75, -.24, .02), (8.6, -.24, .02), (8.6, -.24, 2.66)], .014, "iron", 8, .03), (0, 0, 0), 0, False)
    # opposite the washroom door: the board that says it all
    S.put(z, noticeboard(1.9, 1.0), (1.25, SO + .0, 1.02), PI, False)
    for n, x, h, ro in (("closure", 1.32, 1.58, .01), ("rota", .74, 1.62, -.03), ("menu", 1.72, 1.66, .04), ("football", .50, 1.60, .02), ("union", 1.98, 1.62, -.05), ("lost", 1.02, 1.24, .06), ("sale", 1.66, 1.26, -.04), ("form2", .50, 1.27, .08)): S.dec(z, n, (x, SO + .0155, h), "S", ro=ro, curl=.022)
    S.dec(z, "s_days", (3.05, SO, 1.62), "S"); S.put(z, timeclock(), (4.02, SO + .10, 1.12), PI, False); S.dec(z, "clockface", (4.02, SO + .222, 1.39), "S", w=.18); S.put(z, cardrack(), (4.42, SO, 1.05), PI, False); S.put(z, cardrack(), (3.66 - .01, SO, .30), PI, False); S.item("punch", (4.02, SO + .22, 1.24), .14); S.dec(z, "punch", (4.42, SO + .032, 1.36), "S", ro=.05)
    S.put(z, bench(1.7), (5.75, SO + .24, 0)); S.put(z, blanket(.5, .4, "cloth", 4, .10), (5.35, SO + .24, .445), .3, False); S.dec(z, "paper1", (6.15, SO + .22, .447), "F", ro=2.6, w=.32, curl=.03)
    for i in range(7): S.put(z, tube(bend([(0, 0, 0), (0, .05, -.01), (0, .07, .05)], .02), .005, 6, "steelk"), (5.0 + i * .25, SO, 1.62), 0, False)
    S.put(z, bar((4.9, SO + .01, 1.62), (6.62, SO + .01, 1.62), .02, .10, "table_l", .004), (0, 0, 0), 0, False)
    S.put(z, tint(cloth_hang(.46, .85, "cloth_b", 3), .4, .3), (5.25, SO + .07, 1.61), PI, False); S.dec(z, "eyes", (7.3, SO, 1.55), "S"); S.dec(z, "p_arrow", (8.0 - .05, SO, 1.98), "S", w=.9, u=(1, 0, 0), v=(0, 0, 1)) if False else S.dec(z, "p_arrow", (7.9, SO, 1.95), "S", w=.95)
    S.put(z, ph("korean_fire_extinguisher_01"), (8.62, SO + .14, 0), .4); S.put(z, ph("fire_alarm"), (8.62, SO + .0, 1.45), PI, False, k=1.3); S.dec(z, "cuffs", (-.35, SO, 1.55), "S"); S.dec(z, "s_canteen", (-1.25, SO, 2.24), "S"); S.dec(z, "t_koser", (-3.0, SO, 1.25), "S", w=1.0)
    # the far end: a barricade nobody has moved since
    S.dec(z, "s_exit", (10.995, -1.3, 2.33), "E"); S.put(z, ph("SchoolChair_01"), (10.55, -.75, 0), 2.2); S.put(z, ph("SchoolChair_01"), (10.5, -.72, .42), 2.45, False); S.put(z, ph("SchoolChair_01"), (10.42, -1.75, .28), 1.2, True, R=euler(1.75, .1, 0)); S.put(z, carton(.5, .4, .38), (9.0, -.42, 0), .2); S.put(z, carton(.42, .34, .30, False), (9.05, -.40, .38), -.15, False); S.dec(z, "label", (9.05, -.575, .54), "N", ro=.0, lift=.006)
    S.put(z, table(1.2, .6, .72, "formica", "iron"), (10.62, -1.35, .36), PI / 2, True, R=euler(0, PI / 2 + .12, 0)); S.put(z, bucket(), (9.55, -.45, 0), 1.); S.dec(z, "t_hype", (9.75, SO + 0, 2.45), "S", w=.5) if False else None
    # inside the boarded staff door: years of post
    for i in range(26): S.dec(z, ("form0", "form1", "letter", "paper2", "sale", "form2")[i % 6], (-3.8 + abs(r.normal()) * .28, -1.3 + r.normal() * .22, .004 + i * .0012), "F", ro=r.random() * 6, w=r.uniform(.12, .22), curl=.012, small=True)
    S.dec(z, "t_futa", (-3.995, -.38, 1.5), "W", w=.4)
    # floor: grit, ceiling tile, footprints from the washroom to the hall doors
    for i in range(12): S.dec(z, "boot", (1.3 + i * .72, -1.18 - .09 * (i % 2) - .35 * (i > 9), .002), "F", ro=-PI / 2 + r.normal() * .08, small=True)
    S.small(z, *[m.xf(None, (x, y, 0)) for x, y, n in ((-2.4, -1.5, 10), (4.6, -1.3, 14), (8.0, -1.0, 8)) for m in rubble(r, n, .3, .05, ("slab", "ctile", "ctile"))]); [S.small(z, paperball(r).xf(None, (x, y, 0))) for x, y in ((2.6, -2.0), (6.9, -1.7), (-.2, -.9), (8.9, -2.05))]
    for x, on in ((-2.5, 1), (1.1, 0), (4.7, 1), (8.3, 1)):
        b, t = fluor(1.05, 2, w=.46); S.prop(z, b.xf(None, (x, -1.25, 2.60 - .01))); S.lamps.append(dict(tubes=[q.xf(None, (x, -1.25, 2.59)) for q in t], g=on, c=(1., .95, .82), e=26, name=f"corr{x}"))
def cloth_hang(w, h, m, seed):
    n, k = 40, 40; r = np.random.default_rng(seed); u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, k)); wd = w / 2 * (.35 + .65 * np.clip(v * 2.2, 0, 1) ** .6); f = .045 * (.3 + v) * np.sin(u * 7 + 1.5 * np.sin(v * 3 + r.random() * 6)) + .02 * np.sin(u * 15 + v * 4); X = np.c_[(u * wd).ravel(), (-.05 - .04 * np.sin(v * 3) + f).ravel(), (-v * h).ravel()]; q = M(X, grid(n, k)[:, ::-1], None, m); return J([q, M(X, grid(n, k), None, m)], .4, .3, .1, L=9)
def canteen(S):
    r = S.rng; z = "brk"; E, SO, W = 2.2, -7.6, -4.0
    S.put(z, kitchen(1.9), (E - .30, -3.75, 0), -PI / 2); S.put(z, cupboard(1.5), (E - .155, -3.75, 1.45), -PI / 2, False); S.put(z, ph("electric_stove"), (E - .33, -5.08, 0), -PI / 2)
    b, d = fridge(); S.put(z, b, (E - .32, -5.85, 0), -PI / 2); S.mover("fridge", d.xf(rot(Z_, -PI / 2)), (E - .32 - .30, -5.85 + .28, .03), z, angle=-.35, min=-1.9, max=0, leaf=.55, k="fridge", axis=1)
    S.put(z, ph("vintage_microwave"), (E - .30, -3.08, .90), -PI / 2, False, k=.5); S.put(z, ph("vintage_electric_kettle"), (E - .32, -4.45, .90), 1.0, False); [S.put(z, mug(("white_p", "blue_p", "enamel", "formica_b")[i % 4]), (E - .36 + dx, y, .897), i * 1.3, False) for i, (dx, y) in enumerate(((.0, -4.22), (.10, -4.30), (-.02, -3.30), (.06, -3.98), (-.1, -4.05)))]; S.dec(z, "cups", (E, -4.4, 1.22), "E")
    v, gl, cans = vending(); vx, vy = .35, SO + .42; S.put(z, v, (vx, vy, 0), PI); gl.rnd[:, 1] = 0; gl.mask[:, 0] = .3; S.glass.append((z, gl.xf(rot(Z_, PI), (vx, vy, 0)))); S.vend = [(vx - x, vy - y, q) for x, y, q in cans]
    S.dec(z, "vendtop", (vx, vy + .402, 1.77), "S", w=.80, lift=.003); S.dec(z, "vendside", (vx + .462, vy + .02, .98), "S", u=(0, 1, 0), v=(0, 0, 1), lift=.003); S.item("vend", (vx - .32, vy + .42, 1.05), .2)
    S.lamps.append(dict(tubes=[slab(.60, .01, .10, "tube_off", (vx + .12, vy + .33, 1.62))], g=0, c=(1., .93, .82), e=30, name="vend", col=1))
    # two tables, the last tea break
    for i, (x, y, ya) in enumerate(((-2.55, -6.25, .04), (-2.35, -4.35, -.08))): S.put(z, table(1.5, .78), (x, y, 0), ya)
    ch = "SchoolChair_01"; [S.put(z, ph(ch), (x, y, 0), a) for x, y, a in ((-3.05, -6.95, PI + .2), (-2.1, -6.92, PI - .1), (-2.9, -5.52, .15), (-1.35, -6.2, 1.9), (-2.9, -3.62, .1), (-1.85, -5.12, PI + .4))]; S.put(z, ph(ch), (-.95, -4.75, .30), .7, True, R=euler(-1.62, .05, 0))
    T = .742; S.dec(z, "paper1", (-2.75, -6.25, T), "F", ro=.35, curl=.02); S.dec(z, "paper2", (-2.32, -6.12, T + .001), "F", ro=-.4, curl=.02); S.put(z, mug("enamel"), (-2.98, -6.38, T), 2., False); S.put(z, mug("white_p"), (-2.02, -6.40, T), .6, False); S.dec(z, "cupring", (-2.45, -6.45, T), "F"); S.put(z, ph("round_spectacles"), (-2.62, -6.02, T), 2.8, False); S.put(z, ph("chess_set"), (-2.35, -4.35, T), .2, False, k=.8); S.put(z, mug("blue_p"), (-2.85, -4.2, T), 0, False); S.put(z, ph("russian_food_cans_01", 2), (-1.95, -4.6, T), 0, False, k=2.)
    S.put(z, ph("television_02"), (W + .42, SO + .44, 1.62), -PI * .75, False); S.put(z, bar((W, SO + .3, 1.60), (W + .75, SO + .3, 1.60), .5, .03, "iron", .003), (0, 0, 0), 0, False); S.put(z, ph("dartboard"), (-1.75, SO + .02, 1.73), PI, False); S.dec(z, "calendar", (-.55, SO, 1.62), "S", curl=.02); S.dec(z, "s_smoke", (-2.7, SO, 1.7), "S", w=.22); S.put(z, ph("wall_clock"), (1.05, -2.5, 2.08), 0, False); S.dec(z, "clockface", (1.05, -2.553, 2.08), "N", w=.28); S.dec(z, "menu", (.55, -2.5, 1.55), "N", ro=.03, w=.24)
    S.dec(z, "g18", (W, -6.1 + 1.1 - .2, .55), "W", w=2.6); S.dec(z, "t_heart", (-.2, -2.5, 1.5), "N", w=.8); S.dec(z, "t_funky", (-3.0, SO, 1.0), "S", w=.6); S.dec(z, "dropping", (-3.5, -5.0, .003), "F", small=True)
    S.put(z, ph("metal_trash_can", [4, 5, 6]), (-.55, SO + .35, 0), .4); S.put(z, ph("painted_wooden_chair_01"), (1.35, SO + .40, 0), PI - .3); S.put(z, ph("potted_plant_02", 0), (-3.72, -5.0, .94), 0, False, k=.55) if False else None; S.put(z, ph("medical_box", [0]), (E - .07, -6.55, 1.45), -PI / 2, False, k=1.)
    S.small(z, *[m.xf(None, (x, y, 0)) for x, y, n in ((-1.0, -3.6, 9), (.4, -5.6, 7), (-3.4, -4.0, 9)) for m in rubble(r, n, .3, .05, ("ctile", "slab", "ctile"))]); [S.dec(z, "form1", (r.uniform(-3.6, 1), r.uniform(-7, -3.2), .003), "F", ro=r.random() * 6, curl=.02, small=True) for _ in range(6)]
    for x, y in ((-2.59, -5.62), (-.33, -4.48)): b, t = fluor(1.05, 2, w=.50); S.prop(z, b.xf(None, (x, y, 2.59))); S.lamps.append(dict(tubes=[q.xf(None, (x, y, 2.59)) for q in t], g=1, c=(1., .95, .84), e=22, name=f"brk{x}"))
def office(S):
    r = S.rng; z = "off"; F = 3.0; SO, N, W, E = -7.6, -2.5, -4.0, 2.2
    dk = (-1.0, -5.0); S.put(z, ph("metal_office_desk", [0, 1, 2, 4, 5, 6, 7, 8]), (*dk, F), 0, True); S.mover("deskdrawer", ph("metal_office_desk", 3, center=False), (*dk, F), z, slidey=1, lo=-.42, hi=0, open=-.16, k="tin")
    T = F + .79; ph_b, ph_h = phone_set("plas_cream"); S.put(z, ph_b, (dk[0] + .62, dk[1] + .10, T), .25, False); S.mover("handset", ph_h, (dk[0] + .62, dk[1] + .145, T + .105), z, angle=.25, k="phone"); S.put(z, ph("desk_lamp_arm_01"), (dk[0] - .72, dk[1] + .22, T), .6, False); S.dec(z, "letter", (dk[0] - .12, dk[1] - .08, T + .001), "F", ro=.14, curl=.015); S.dec(z, "form0", (dk[0] + .22, dk[1] + .12, T + .001), "F", ro=-.3, curl=.015); S.dec(z, "cupring", (dk[0] + .28, dk[1] - .2, T), "F"); S.put(z, mug("white_p"), (dk[0] + .36, dk[1] - .10, T), 1.8, False); S.put(z, ph("binder_notebook", 1), (dk[0] - .38, dk[1] + .02, T), 1.4, False); S.put(z, ph("stationery_supplies", 1), (dk[0] + .1, dk[1] + .32, T), 0, False); S.put(z, ph("vintage_stapler"), (dk[0] - .42, dk[1] - .22, T), .5, False); [S.put(z, ph("office_notepads", i), (dk[0] + x, dk[1] + y, T), a, False) for i, x, y, a in ((6, -.05, .28, .1), (1, .42, .28, .4))]
    S.put(z, ph("metal_stool_02"), (dk[0] + .1, dk[1] - .85, F), .5); S.put(z, ph("painted_wooden_chair_01"), (dk[0] + .5, dk[1] + .95, F), .2)
    for i in range(4):
        b, dr = cabinet4(out=((2, .34),) if i == 1 else ((3, .10), (0, .22)) if i == 3 else ()); x = -3.55 + i * .485; S.put(z, b, (x, SO + .33, F), PI)
        for j, (p, m, o_) in enumerate(dr):
            m = m.xf(rot(Z_, PI)); q = (x - p[0], SO + .33 - p[1], F + p[2])
            if (i, j) in ((1, 2), (3, 0)): S.mover(f"file{i}{j}", m, (q[0], q[1], q[2]), z, slidey=1, lo=0, hi=.50, open=o_, k="tin")
            else: S.prop(z, m.xf(None, (q[0], q[1] + o_, q[2])))
    S.put(z, ph("drawer_cabinet"), (-1.0, SO + .30, F), PI); [S.put(z, carton(.38, .28, .26, False), (-3.4 + i * .5, SO + .33, F + 1.335), r.normal() * .1, False) for i in range(3)]
    S.dec(z, "blue1", (.95, SO, F + 1.45), "S"); S.dec(z, "blue2", (1.55 - 3.3 - 1.0, N, F + 1.45), "N"); S.dec(z, "board", (.25, N, F + 1.42), "N", w=1.7); S.put(z, noticeboard(1.76, 1.24), (.25, N + .012, F + .80), 0, False); S.dec(z, "calendar", (1.75, N, F + 1.5), "N", ro=.04, w=.26); S.dec(z, "t_kaos", (W, -5.0 + .04, F + .62), "W", w=.9); S.dec(z, "s_office", (2.4, -2.72, F + 1.6), "W", w=.36)
    # drawing table by the window
    S.put(z, J([bar((x, -.3, 0), (x, .3, 0.02), .05, .04, "table_l", .004) for x in (-.5, .5)] + [bar((x, 0, 0), (x, 0, .80), .05, .05, "table_l", .004) for x in (-.5, .5)] + [B(1.3, .9, .03, "table_l", 0, 0, 0, .004).xf(rot(X_, .5), (0, 0, .92)), B(1.3, .03, .03, "table_l", 0, -.45, -.0, .004).xf(rot(X_, .5), (0, 0, .94)), B(1.1, .05, .008, "table_l", 0, -.12, .02).xf(rot(X_, .5), (0, 0, .92))]), (W + .62, -3.55, F), PI / 2 + PI); c_, s_ = math.cos(.5), math.sin(.5); S.dec(z, "blue1", (W + .62 + .02, -3.55, F + .945), "F", u=(0, 1, 0), v=(-c_, 0, s_), w=.8, curl=.03); S.put(z, ph("wooden_stool_01"), (W + 1.35, -3.6, F), .4)
    S.put(z, ph("potted_plant_02", 0), (W + .28, -7.1 + .15, F), 0, False, k=.6) if False else None; S.put(z, ph("metal_trash_can", [2, 0, 3]), (.35, -5.6, F), 1., True, k=.55); [S.small(z, paperball(r).xf(None, (.35 + r.normal() * .35, -5.6 + r.normal() * .35, F))) for _ in range(9)]
    for i in range(34): S.dec(z, ("form0", "form1", "form2", "letter", "sale", "rota")[i % 6], (np.clip(r.normal() * 1.1 - 2.2, -3.8, 1.9), np.clip(-6.2 + r.normal() * .7, -7.1, -3), F + .003 + i * .0007), "F", ro=r.random() * 6, curl=.014, small=True)
    for x in (-2.4, .6): b, t = fluor(1.2, 2); S.prop(z, b.xf(None, (x, -4.9, 5.54))); S.lamps.append(dict(tubes=[q.xf(None, (x, -4.9, 5.54)) for q in t], g=1, c=(1., .95, .84), e=20, name=f"off{x}"))
def stores(S):
    r = S.rng; z = "sto"; N, SO, W = -7.75, -12.0, -4.0
    for y, ya in ((N - .46, 0), (SO + .46, PI)):
        for i, x in enumerate((-2.7, -.25)):
            S.put(z, racking(2.38, .8, 2.5, (.14, .98, 1.78)), (x, y, 0), ya)
            for j, l in enumerate((.225, 1.065, 1.865)):
                xx = x - 1.0
                while xx < x + .95:
                    k = r.integers(9); w = .4
                    if k < 3: w = r.uniform(.3, .55); S.put(z, carton(w, r.uniform(.3, .5), r.uniform(.2, .42), bool(r.random() < .4)), (xx + w / 2, y + r.normal() * .06, l), r.normal() * .08, False); r.random() < .6 and S.dec(z, "label", (xx + w / 2, y + (-1 if ya == 0 else 1) * .27, l + .1), "N" if ya == 0 else "S", w=.12, lift=.02) if False else None
                    elif k == 3: w = .30; S.put(z, ph(("oil_tin", "small_oil_can_01", "metal_jerrycan", "industrial_pastic_container")[r.integers(3)], None if True else 0), (xx + .15, y + r.normal() * .1, l), r.random() * 6, False)
                    elif k == 4: w = .42; S.put(z, J(flange(.13, "gmach") + [q.xf(None, (0, 0, .16)) for q in flange(.13, "gmach")] + [C(.075, .16, "gmach")]), (xx + .2, y, l), r.random(), False)
                    elif k == 5 and j < 2: w = .5; S.put(z, ph("cement_bag"), (xx + .25, y, l), PI / 2 + r.normal() * .1, False, k=.8)
                    elif k == 6: w = .36; q, wh = valve(.07); S.put(z, J(q), (xx + .17, y, l + .03), 0, False)
                    else: w = r.uniform(.15, .4)
                    xx += w + .05
    S.put(z, shelving(1.6, .36, 2.0, 6), (W + .22, -9.85, 0), PI / 2)
    for i in range(5):
        for j in range(9):
            if r.random() < .85: S.put(z, bin_(m=("red_p", "blue_p", "yellow_p")[(i + j // 4) % 3]), (W + .24, -10.52 + j * .168, .135 + i * .369), PI / 2, False)
    # issue counter across half the opening
    S.put(z, J([B(1.9, .55, .05, "table", 0, 0, 1.0, .006), B(1.86, .03, .95, "osb", 0, -.22, .49, .002)] + [B(.06, .40, .95, "timber", x, .02, .49) for x in (-.85, 0, .85)]), (1.55, -10.55, 0), PI / 2); S.dec(z, "s_issue", (1.553 + .24, -10.55, .62), "W", lift=.002); S.dec(z, "blue1", (1.5, -10.8, 1.027), "F", ro=1.3, w=.6, curl=.03); S.put(z, ph("clipboard"), (1.5, -10.2, 1.027), 1.2, False); S.put(z, ph("retro_multimeter"), (1.6, -10.0, 1.027), 1.9, False)
    S.put(z, ph("hand_truck"), (-.2, -9.65, 0), 2.4); S.put(z, crate(.9, .6, .6, False), (-1.7, -9.8, 0), .3); S.put(z, ph("wooden_ladder_02"), (1.95, -11.8, 0), PI, True, k=1.); S.put(z, ph("Barrel_01"), (-2.55, -10.55, 0), .3) if False else None
    S.small(z, *[m.xf(None, (r.uniform(-3, 1.5), r.uniform(-10.8, -9), 0)) for m in rubble(r, 14, .3, .04)]); S.dec(z, "oil2", (-.6, -10.2, .002), "F"); S.dec("hall", "s_stores", (2.4, -8.75, 2.76), "W", w=.6); S.dec(z, "t_kaos", (-1.4, SO + 0, 2.62), "S", w=.6) if False else None
    for x in (-2.6, .2): b, t = fluor(1.2, 2); S.prop(z, b.xf(None, (x, -9.9, 2.79))); S.lamps.append(dict(tubes=[q.xf(None, (x, -9.9, 2.79)) for q in t], g=1, c=(1., .95, .84), e=20, name=f"sto{x}"))
def switch(S):
    r = S.rng; z = "ele"; N, SO, W = -12.15, -15.0, -4.0
    b, lv = breaker_box(); S.put(z, b, (.75, N - .11, 1.05), 0, False); S.box(.45, N - .3, 1.05, N, 2, .7); S.mover("breaker", lv, (.75 + .275, N - .13, 1.425), z, angle=0, min=-2.5, max=0, k="lever", axisx=1); S.item("breaker", (1.02, N - .2, 1.55), .22)
    S.dec(z, "s_volts", (.02, N, 1.72), "N"); S.dec(z, "s_switch", (2.4, -12.95, 1.75), "W", w=.36) if False else S.dec("hall", "s_switch", (2.4, -13.75, 2.2), "W"); S.dec("hall", "s_volts", (2.4, -12.95, 1.6), "W", w=.24)
    for i, (n, x, h, k) in enumerate((("power_box_01", -.55, 1.55, 1.), ("utility_box_01", -1.15, 1.5, 1.), ("utility_box_02", -1.75, 1.45, 1.), ("power_box_01", -.55, .85, 1.))): S.put(z, ph(n), (x, N - .06, h), 0 if n[0] == "u" else -PI / 2, False)
    S.put(z, J([B(.9, .5, 1.9, "cab_grey", 0, 0, .95, .01), B(.42, .012, 1.7, "cab_grey", -.22, -.256, .98, .004), B(.42, .012, 1.7, "cab_grey", .22, -.256, .98, .004)] + [C(.05, .02, "bake_black", x, -.27, 1.5, "y") for x in (-.32, -.12)] + [C(.022, .02, m, .10 + i * .07, -.265, 1.55, "y") for i, m in enumerate(("red_p", "yellow_p", "gmach", "bake_black"))] + [B(.03, .02, .14, "bake_black", .02, -.27, 1.05, .004)] + [slab(.3, .003, .01, "iron", (-.22, -.263, .3 + i * .03)) for i in range(8)]), (-3.0, N - .27, 0)); S.put(z, ph("old_military_compressor", list(range(PARTS["old_military_compressor"]))), (-1.9, -14.45, 0), PI / 2) if True else None
    for i in range(6): S.prop(z, pipe([(-1.9 + i * .42, N - .03, 1.9), (-1.9 + i * .42, N - .03, 2.6 - .05 * i), (2.18, N - .03, 2.6 - .05 * i)], .013, "galv", 8, .05, mask=(.4, .3, 0, .4)))
    # the copper has been stripped and taken; the sheaths are still here
    for i in range(22): x, y = r.normal() * .55 - .1, -13.7 + r.normal() * .4; a = r.random() * TAU; n = 14; t = np.linspace(0, 1, n); q = np.c_[x + np.cumsum(np.cos(a + np.cumsum(r.normal(size=n) * .4)) * .045), y + np.cumsum(np.sin(a + np.cumsum(r.normal(size=n) * .4)) * .045), .006 + .01 * r.random() + 0 * t]; S.small(z, tube(spline(q, 24), .0045, 6, ("rubber", "red_p", "blue_p", "yellow_p", "bake_black")[i % 5], mask=(.4, .2, 0, .2)))
    S.put(z, ph("bolt_cutters_01"), (.35, -13.55, 0), .8, False); S.put(z, ph("metal_tool_chest", [0, 1, 2, 3, 6], center=False), (1.55, -14.6, 0), PI + .2); S.put(z, ph("portable_generator" if False else "metal_jerrycan"), (.9, -14.65, 0), .4); S.put(z, ph("sledgehammer_01"), (1.9, N - .12, 0), .2, False) if False else None
    S.dec(z, "t_reik", (-1.2, SO, 1.3), "S", w=1.2); S.dec(z, "oil", (-2.4, -14.0, .002), "F"); S.lamps.append(dict(tubes=[lathe([(0, 0), (.035, .01), (.04, .05), (.02, .09), (0, .09)], 14, "tube_off").xf(None, (.75, N - .16, 2.22))], g=0, c=(1., .45, .14), e=70, name="pilot")); S.put(z, J([B(.10, .14, .02, "iron", 0, 0, 0), wheel(.055, "iron").xf(None, (0, -.03, -.05))]), (.75, N - .13, 2.34), 0, False)
    S.lamps.append(dict(tubes=[lathe([(0, 0), (.028, .012), (.030, .04), (.014, .075), (0, .08)], 14, "tube_off").xf(None, (-.9, -13.6, 2.32))], g=1, c=(1., .80, .52), e=420, name="bulb")); S.prop(z, tube([(-.9, -13.6, 2.42), (-.9, -13.6, 2.85)], .004, 6, "rubber"), C(.018, .05, "bake_black", -.9, -13.6, 2.39))
