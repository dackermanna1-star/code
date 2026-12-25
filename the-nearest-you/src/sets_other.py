"""Every other set in the film. Each function builds a scene and leaves a camera in place."""
import math, random
from studio import *
from sets_room import cup, coat, paper, wineglass, WARM, DAY, NIGHT


def enfilade(cam_y=-3.2, n=6, D=2.7):
    """Rooms behind rooms, doors standing open. One light group per room (r0..)."""
    reset(); H = 2.9; W = 2.0; dw = .52
    pl = [texmat('beige_wall_001', .4, tint=t, sat=.2, val=.92, bump=.4) for t in ((.60, .62, .62), (.70, .69, .64), (.55, .59, .60))]
    fl = texmat('old_wood_floor', .42, tint=(.62, .54, .47), sat=.7, val=.8, rough_mul=.7, rot=math.pi / 2); wh = WHITE(); ce = mat('c', (.55, .54, .52), .9)
    bb(-W - .3, W + .3, -4.4, n * D + .2, -.1, 0, fl); bb(-W - .3, W + .3, -4.4, n * D + .2, H, H + .1, ce)
    for i in range(n):
        y = i * D; p = pl[i % 3]; side = -1 if i % 2 == 0 else 1
        wall_x(y, -W - .1, W + .1, H, [(-dw, dw, 0, 2.25)] if i < n - 1 else [], p, t=.18, base=wh, trim=wh)
        y0, y1 = y - D + .18, y
        for s in (-1, 1):
            if i == 0: y0 = -4.4
            op = [(y0 + .55, y1 - .55, .7, 2.4)] if s == side and i > 0 else []
            wall_y(s * W, y0, y1, H, op, p, t=.26, base=wh, trim=wh, sgn=s)
            if op: sash_y(s * (W + .13), op[0][0], op[0][1], .7, 2.4, 2, 4, wh)
        if i > 0:
            c = (DAY, (1, .93, .84), (.88, .94, 1))[i % 3]
            area((side * (W + 1.5), (y0 + y1) / 2 + .3, 2.7), (-side * .4, (y0 + y1) / 2, .2), 1.5, 170, c, f'r{i}', size_y=1.6)
        if i < n - 1:
            d = panel_door(dw * 2 - .02, 2.22, m=wh); s = 1 if i % 2 else -1
            d.location = (s * (dw - .01), y + .16, .008); d.rotation_euler = (0, 0, math.radians(83 if s < 0 else 97))
    ph('painted_wooden_chair_01', (-1.15, (n - 2) * D + 1.6, 0), rz=150); ph('painted_wooden_chair_01', (.0, (n - 1) * D - .55, 0), rz=180)
    area((0, -4.2, 2.2), (0, 0, 1.2), 2.0, 14, DAY, 'r0')
    camera((0, cam_y, 1.42), (0, 20, 1.36), lens=34)


def windows_atlas(cols=6, rows=4):
    """Front elevation of a building. 24 furnished windows, straight on, to be tiled without end."""
    reset(); mw, mh = 2.6, 2.9; ww, wh_ = 1.35, 1.8; rnd = random.Random(7)
    ext = texmat('painted_plaster_wall', .35, tint=(.33, .34, .36), sat=.2, val=.7, bump=1); fr = mat('frame', (.34, .34, .33), .5); sill = mat('sill', (.28, .28, .28), .8)
    walls = [mat('w%d' % i, c, .9) for i, c in enumerate([(.52, .50, .44), (.38, .43, .42), (.50, .40, .33), (.42, .42, .46), (.55, .53, .50)])]
    fl = mat('fl', (.16, .09, .05), .5); wd = mat('wd', (.20, .11, .055), .45); lt = mat('lt', (.5, .47, .42), .6); dk = mat('dk', (.035, .03, .03), .7)
    cl = [cloth_mat(c, .4) for c in ((.60, .56, .48), (.42, .20, .14), (.25, .32, .34), (.66, .64, .60))]; shade = cloth_mat((.75, .62, .42), .6); green = mat('g', (.03, .09, .03), .6)
    k = 0
    for r in range(rows):
        for c in range(cols):
            x, z = (c - (cols - 1) / 2) * mw, (r - (rows - 1) / 2) * mh; x0, x1, z0, z1 = x - ww / 2, x + ww / 2, z - .82, z - .82 + wh_; T = .3
            for a in (bb(x - mw / 2, x0, 0, T, z - mh / 2, z + mh / 2, ext), bb(x1, x + mw / 2, 0, T, z - mh / 2, z + mh / 2, ext), bb(x0, x1, 0, T, z - mh / 2, z0, ext), bb(x0, x1, 0, T, z1, z + mh / 2, ext)): pass
            bb(x0 - .09, x1 + .09, -.07, .02, z0 - .07, z0, sill, .008); bb(x0 - .09, x1 + .09, -.03, .01, z1, z1 + .1, sill, .006)
            for a, b in ((x0, x0 + .05), (x1 - .05, x1), (x - .025, x + .025)): bb(a, b, .10, .15, z0, z1, fr)
            for a, b in ((z0, z0 + .05), (z1 - .05, z1), (z0 + wh_ * .66, z0 + wh_ * .66 + .04)): bb(x0, x1, .10, .15, a, b, fr)
            w = walls[rnd.randrange(5)]; f, cy, dep = z - 1.25, z + 1.28, 3.0; X0, X1 = x - mw / 2 + .06, x + mw / 2 - .06
            bb(X0, X1, dep, dep + .05, f, cy, w); bb(X0 - .04, X0, T, dep, f, cy, w); bb(X1, X1 + .04, T, dep, f, cy, w); bb(X0, X1, T, dep, f - .05, f, fl); bb(X0, X1, T, dep, cy, cy + .05, mat('ce', (.5, .48, .44), .9))
            # one lamp, one table, two kinds of chair
            tx = x + (-.28, .28)[k % 2]; ty = 1.55; th = f + .76
            bb(tx - .42, tx + .42, ty - .32, ty + .32, th - .04, th, wd, .005)
            for sx in (-.38, .38):
                for sy in (-.28, .28): bb(tx + sx - .022, tx + sx + .022, ty + sy - .022, ty + sy + .022, f, th - .04, wd)
            kind = (k // 2) % 2; sd = -1 if (k // 4) % 2 else 1; cx = tx + sd * .55
            for sx in (-.17, .17):
                for sy in (-.17, .17): bb(cx + sx - .016, cx + sx + .016, ty + sy - .016, ty + sy + .016, f, f + .45, lt if kind else dk)
            bb(cx - .19, cx + .19, ty - .19, ty + .19, f + .44, f + .47, lt if kind else dk, .004); bx = cx + sd * .18
            if kind:
                for i in range(4): bb(bx - .012, bx + .012, ty - .18 + i * .12 - .015, ty - .18 + i * .12 + .015, f + .47, f + .95, lt)
                bb(bx - .014, bx + .014, ty - .2, ty + .2, f + .9, f + .98, lt)
            else: bb(bx - .014, bx + .014, ty - .19, ty + .19, f + .62, f + .92, dk, .004)
            hang = (k // 3) % 3 != 0; lx = tx if hang else tx - sd * .25; lz = z + .52 if hang else th + .36
            if hang: lathe([(.03, .16), (.06, .15), (.17, 0), (.165, 0), (.055, .145), (.03, .155)], shade if k % 5 else dk, (lx, ty, lz)); cyl((lx, ty, (lz + .16 + cy) / 2), .004, cy - lz - .16, dk)
            else: lathe([(.075, .2), (.13, 0), (.128, 0), (.073, .2)], shade, (lx, ty, lz - .08)); cyl((lx, ty, th + .14), .012, .28, dk); cyl((lx, ty, th + .01), .06, .02, dk)
            point((lx, ty, lz + .02), rnd.uniform(9, 15), (1, rnd.uniform(.58, .72), rnd.uniform(.28, .42)), .03, 'in')
            if k % 3 != 1: bb(x + sd * -.35 - .2, x + sd * -.35 + .2, dep - .03, dep, z + .1, z + .1 + (.3, .52)[k % 2], dk); bb(x + sd * -.35 - .17, x + sd * -.35 + .17, dep - .04, dep - .02, z + .13, z + .07 + (.3, .52)[k % 2], walls[(k + 2) % 5])
            if k % 4 == 1:
                for i in range(16): a = i * 2.4; bpy.ops.mesh.primitive_uv_sphere_add(radius=.05, location=(x - sd * .42 + .09 * math.cos(a), .42 + .05 * math.sin(a), z0 + .2 + .018 * i), segments=8, ring_count=6); bpy.context.object.scale = (1, .5, 1.5); bpy.context.object.data.materials.append(green)
                cyl((x - sd * .42, .42, z0 + .06), .07, .13, mat('pot', (.35, .14, .07), .8))
            m = cl[k % 4]; g = (.2, .34, .27, .16)[(k // 2) % 4]
            if k % 6 != 5: curtain((x0 - .05, .4), (x0 + g, .4), z0 - .1, z1 + .1, m, folds=4, depth=.03, seed=k); curtain((x1 - g, .4), (x1 + .05, .4), z0 - .1, z1 + .1, m, folds=4, depth=.03, seed=k + 50)
            k += 1
    area((-14, -26, 20), (0, 0, 0), 14, 5200, (.42, .56, .88), 'ext'); area((9, -16, -14), (0, 0, -2), 6, 520, (1, .62, .32), 'ext')
    c = camera((0, -60, 0), (0, 0, 0), lens=36 * 60 / (cols * mw)); return cols, rows


def stairwell(floors=7):
    """Straight down a square stairwell. One light group per landing (s0 = nearest)."""
    reset(); R, r, fh = 2.1, .62, 3.1; wood = mat('tread', (.17, .10, .06), .4, coat=.2); pl = mat('pl', (.46, .45, .41), .85); iron = mat('iron', (.02, .02, .022), .4, .6); rail = mat('rail', (.16, .07, .03), .25, coat=.6)
    n = 9; run = 2 * r / n
    for f in range(floors):
        zb = -f * fh
        for q in range(4):
            a = q * math.pi / 2; z0 = zb - q * fh / 4; e = link(bpy.data.objects.new('q', None)); parts = []
            parts.append(bb(-R, -r, -R, -r, z0 - .14, z0, wood, .01))            # corner landing
            for i in range(n):
                z = z0 - (i + 1) * fh / 4 / (n + 1); x = -r + i * run
                parts.append(bb(x - .012, x + run, -R, -r, z - .035, z, wood, .006)); parts.append(bb(x, x + run, -R, -r - .02, z - .20, z - .035, pl))
                for u in (.25, .75): parts.append(cyl((x + run * u, -r + .015, z + .44), .0075, .9, iron, seg=10))
            zs, ze = z0 + .88, z0 - fh / 4 + .88; L = math.hypot(2 * r + .1, zs - ze)
            parts.append(box((0, -r + .015, (zs + ze) / 2), (L, .055, .05), rail, .012, rot=(0, math.atan2(zs - ze, 2 * r + .1), 0)))
            for p in parts: p.parent = e
            e.rotation_euler = (0, 0, a)
        for s, (x0, x1, y0, y1) in enumerate(((-R - .1, -R, -R, R), (R, R + .1, -R, R), (-R, R, -R - .1, -R), (-R, R, R, R + .1))): bb(x0, x1, y0, y1, zb - fh, zb, pl)
        g = f's{f}'; point((-R + .22, -R + .22, zb - .55), 130, (1, .70, .42), .06, g); lathe([(0, .0), (.07, .01), (.10, .06), (.07, .12), (0, .13)], mat('gl', (.9, .8, .6), .4, emit=(1, .75, .45), estr=2), (-R + .16, -R + .16, zb - .50)).lightgroup = group(g)
    bb(-R, R, -R, R, -floors * fh - .1, -floors * fh, mat('fl', (.10, .10, .10), .3))
    area((0, 0, 3.0), (0, 0, -5), 2.4, 40, NIGHT, 'top'); camera((0, 0, 1.9), rot=(0, 0, 0), lens=24)


def torsion():
    """The Seattle experiment: a pierced disc hung on a fibre above another. Close, dark, metallic."""
    reset(); al = mat('al', (.80, .79, .76), .22, 1); gold = mat('gold', (.85, .58, .24), .2, 1); dk = mat('dk', (.05, .05, .055), .35, .8)
    R1 = [(18, .0150, .0026, 0), (36, .0215, .0013, .05)]
    holed_disc(0, .030, .0022, R1, al); holed_disc(.0062, .027, .0018, [(18, .0150, .0026, .10), (36, .0212, .0013, .09)], gold)
    cyl((0, 0, .012), .0035, .012, gold, bevel=.0006); cyl((0, 0, .022), .0012, .010, al); cyl((0, 0, .12), .00012, .19, mat('w', (.9, .9, .9), .3, 1), seg=12)
    for i in range(3): a = i * 2.094 + .52 + 1.047; cyl((.045 * math.cos(a), .045 * math.sin(a), .05), .0022, .16, dk)
    cyl((0, 0, -.012), .06, .018, dk, bevel=.002)
    area((-.22, .10, .10), (0, 0, .004), .10, .9, (.75, .87, 1), 'cool', size_y=.25); area((.25, -.02, .05), (0, 0, .004), .04, .28, (1, .72, .42), 'warm', size_y=.2); area((0, .3, .16), (0, 0, 0), .25, .5, (.8, .9, 1), 'back')
    camera((.018, -.118, .046), (0, 0, .0085), lens=62, fstop=8, focus=.112)


def book():
    """A closed book, almost edge-on: hundreds of pages, each one flat, each one alone."""
    reset(); rnd = random.Random(3); w, d, n = .135, .205, 210; pg = [mat('p%d' % i, (.66 - .04 * i, .60 - .045 * i, .48 - .05 * i), .95) for i in range(4)]; cv = texmat('hessian_230', 22, tint=(.10, .13, .15), sat=.3, val=.7); z = .004
    bb(-.004, w + .004, -.004, d + .004, 0, .0032, cv, .0008)
    for i in range(n):
        t = .000115; gap = .00003 if i != 118 else .00075; bow = 0
        o = bb(rnd.uniform(0, .0006), w - rnd.uniform(0, .0005), rnd.uniform(0, .0005), d, z, z + t, pg[rnd.randrange(4)]); z += t + gap * rnd.uniform(.5, 1.6)
    bb(-.004, w + .004, -.004, d + .004, z + .0004, z + .0036, cv, .0008); bb(w - .001, w + .004, -.004, d + .004, 0, z + .0036, cv, .0008)
    bb(-1, 1, -1, 1, -.05, 0, texmat('black_walnut_veneer_01', 1.4, tint=(.6, .5, .42), val=.6, rough_mul=.8))
    area((-.30, -.16, .10), (.04, 0, .015), .06, 1.0, (1, .70, .40), 'lamp', size_y=.12); area((.3, .5, .35), (.05, .05, 0), .3, .9, NIGHT, 'cool'); area((-.02, -.4, .03), (.05, 0, .015), .15, .16, (1, .85, .7), 'fill')
    camera((-.055, -.125, .030), (.052, .01, .0155), lens=60, fstop=4.5, focus=.150)


def sherry():
    """Princeton, one night in 1954: three small glasses, a lamp, a pad of paper."""
    reset(); bb(-3, 3, -2, 4, -.06, 0, texmat('black_walnut_veneer_01', .9, tint=(.62, .47, .36), val=.75, rough_mul=.7, coat=.25))
    wall = texmat('dark_paneled_wood', .5, tint=(.5, .4, .32), val=.6) if os.path.exists(TEX + '/dark_paneled_wood') else mat('wp', (.09, .05, .03), .5)
    bb(-4, 4, 2.4, 2.5, -1, 3, wall)
    for (x, y, f) in ((-.13, .02, .75), (.10, .17, .5), (.33, -.03, .12)): wineglass((x, y, 0), fill=f, h=.135, r=.026, wine=(.62, .20, .03))
    g = mat('glass', (1, 1, 1), 0, trans=1); p = [(0, 0), (.052, 0), (.056, .012), (.056, .11), (.02, .165), (.017, .21), (.021, .222), (.018, .222), (.0145, .21), (.0172, .164), (.0525, .109), (.0525, .014), (0, .012)]
    lathe(p, g, (.27, .42, 0)); lathe([(0, .0125), (.0520, .0145), (.0520, .075), (0, .075)], mat('sh', (.62, .20, .03), 0, trans=1, ior=1.34), (.27, .42, 0)); lathe([(0, .222), (.016, .222), (.022, .245), (.014, .27), (0, .274)], g, (.27, .42, 0))
    paper((-.40, .16, .001), 14); paper((-.385, .15, .002), 9, tex='hand2'); cyl((-.33, .05, .0075), .0036, .17, mat('pencil', (.45, .27, .04), .4), seg=6, rot=(math.pi / 2, 0, 1.0), smooth=False)
    ph('desk_lamp_arm_01', (-.72, .62, 0), rz=-55, dark=(.5, .6)); spot((-.46, .40, .60), (.02, .05, 0), 15, 105, .8, WARM, .03, 'lamp')
    area((1.8, 1.2, 1.7), (0, .1, 0), .5, 16, NIGHT, 'night'); area((-.5, 2.2, .5), (0, .1, .06), .5, 9.0, (1, .62, .32), 'back', cam=False); area((.5, 1.9, .32), (.1, .1, .08), .7, 3.5, (1, .66, .36), 'back', size_y=.3)
    for i in range(7): bb(-1.3 + i * .42, -1.3 + i * .42 + .0, 2.38, 2.39, .4, .5)
    camera((.02, -.72, .165), (.06, .1, .062), lens=46, fstop=3.2, focus=.76)


def hotel_desk():
    """Copenhagen, an afternoon in 1959. Beer, stationery, something else."""
    reset(); bb(-1.2, 1.2, -.7, .6, -.05, 0, texmat('oak_veneer_01', .8, tint=(.72, .60, .48), val=.75, rough_mul=.8, coat=.15)); pl = texmat('beige_wall_001', .45, tint=(.62, .63, .60), sat=.25, val=.9, bump=.5)
    wh = WHITE(); wall_x(1.5, -2.6, 2.6, 2.2, [(-1.0, .55, .10, 2.0)], pl, t=.25, trim=wh)
    e = link(bpy.data.objects.new('e', None))
    for a, b, c, d in ((-1.0, -.94, .10, 2.0), (.49, .55, .10, 2.0), (-.25, -.20, .10, 2.0), (-1.0, .55, .10, .17), (-1.0, .55, 1.94, 2.0), (-1.0, .55, 1.3, 1.335)): bb(a, b, 1.62, 1.66, c, d, wh, .004)
    curtain((-1.15, 1.42), (-.72, 1.42), -.6, 2.15, cloth_mat((.66, .64, .58), .55), folds=5, depth=.035, seed=2); curtain((.30, 1.42), (.72, 1.42), -.6, 2.15, cloth_mat((.66, .64, .58), .55), folds=5, depth=.035, seed=4)
    bb(-6, 6, 9, 9.1, -4, 6, mat('sky', (0, 0, 0), 1, emit=(.72, .80, .88), estr=1.1)).lightgroup = group('day')
    for i in range(6): paper((-.10 + .006 * i, -.16 + .004 * i, .0006 + .0007 * i), 3 - 2.2 * i, (.148, .21), (.74, .72, .66), 'hand1' if i == 5 else None)
    paper((-.36, -.02, .001), -24, (.148, .21), (.74, .72, .66)); cyl((.045, -.20, .0085), .0042, .135, mat('pen', (.02, .02, .025), .15, coat=1), rot=(math.pi / 2, 0, -.5))
    g = thin_glass(); p = [(0, 0), (.029, 0), (.031, .006), (.036, .15), (.0345, .15), (.0295, .012), (0, .010)]; bx = (.10, .10, 0)
    lathe(p, g, bx); lathe([(0, .0085), (.0292, .0115), (.0332, .108), (0, .108)], liquid((.95, .58, .13)), bx); lathe([(0, .1082), (.0333, .1082), (.0338, .124), (.026, .128), (0, .127)], mat('foam', (.78, .74, .64), .9), bx)
    area((-.9, 3.2, 2.3), (.0, .0, 0), 1.5, 190, (1, .93, .82), 'day', size_y=1.6); area((1.8, -1.2, 1.5), (0, 0, 0), .8, 5, DAY, 'fill')
    camera((.02, -.80, .265), (.045, .12, .070), lens=44, fstop=3.5, focus=.86)


def everett_table(day=False):
    """A dining table in Virginia. Ashtray, glass, papers, a chair nobody is sitting in."""
    reset(); pan = texmat('dark_paneled_wood', .42, tint=(.62, .50, .40), val=.75, sat=.8) if os.path.exists(TEX + '/dark_paneled_wood') else mat('p', (.12, .07, .045), .5)
    bb(-3.4, 3.4, 0, .1, 0, 2.6, pan); bb(-3.4, 3.4, -5, .1, -.1, 0, texmat('linoleum_brown', .5, tint=(.5, .45, .4), val=.7)); bb(-3.4, 3.4, -5, .1, 2.6, 2.7, mat('c', (.4, .38, .34), .9)); bb(3.0, 3.1, -5, 0, 0, 2.6, pan); bb(-3.1, -3.0, -5, 0, 0, 2.6, pan)
    ph('dining_table', (0, -1.55, 0), dark=(.6, .8)); T = .76
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); hit = bpy.context.scene.ray_cast(dg, Vector((.1, -1.6, 2.0)), Vector((0, 0, -1))); T = hit[1].z if hit[0] else T
    ph('dining_chair_02', (-.25, -.72, 0), rz=172, dark=(.6, .8)); ph('dining_chair_02', (1.35, -1.5, 0), rz=84, dark=(.6, .8)); ph('dining_chair_02', (-1.38, -1.62, 0), rz=-97, dark=(.6, .8))
    cer = mat('ash', (.30, .20, .10), .15, coat=.6); a = (.42, -1.40, T); lathe([(0, 0), (.062, 0), (.072, .03), (.066, .031), (.055, .010), (0, .008)], cer, a)
    cyl((a[0] + .052, a[1] - .02, T + .036), .004, .062, mat('cig', (.75, .74, .70), .9), rot=(0, math.radians(80), .4)); em = mat('emb', (.2, .02, 0), .9, emit=(1, .25, .04), estr=14); cyl((a[0] + .024, a[1] - .032, T + .031), .0041, .004, em, rot=(0, math.radians(80), .4)).lightgroup = group('ember')
    g = thin_glass(); lathe([(0, 0), (.036, 0), (.040, .085), (.038, .085), (.0335, .012), (0, .012)], g, (.14, -1.52, T)); lathe([(0, .0125), (.0334, .0125), (.0350, .036), (0, .036)], liquid((.85, .38, .07)), (.14, -1.52, T))
    rnd = random.Random(4)
    for i in range(9): paper((-.10 + rnd.uniform(-.03, .03), -1.46 + rnd.uniform(-.02, .02), T + .001 + .0011 * i), rnd.uniform(-9, 9), (.216, .279), (.70, .68, .60), 'type1')
    paper((-.02, -1.12, T + .001), 31, (.216, .279), (.70, .68, .60), 'hand1'); cyl((-.06, -1.60, T + .016), .004, .15, mat('pen', (.02, .02, .02), .2), rot=(math.pi / 2, 0, 1.1)); ph('cigarette_pack', (.62, -1.58, T), rz=20, rot=(math.radians(90), 0, .5))
    ph('drawer_cabinet', (2.1, -.30, 0), dark=(.55, .7)); ph('hanging_picture_frame_03', (-1.15, -.03, 1.25), dark=(.18, .5))
    x, y = 0, -1.5; lathe([(.02, .20), (.05, .19), (.23, 0), (.225, 0), (.046, .182), (.02, .192)], mat('sh', (.20, .10, .03), .35), (x, y, 1.60)); cyl((x, y, 2.2), .004, .8, mat('cord', (.02, .02, .02), .6)); point((x, y, 1.66), 24, (1, .60, .28), .035, 'lamp')
    area((-2.9, -3.0, 1.7), (.2, -1.3, .8), 1.0, 45, DAY, 'day', size_y=1.3); area((2.6, -4.4, 2.2), (0, -1, .6), .8, 9, NIGHT, 'night')
    camera((.55, -3.15, 1.52), (.20, -1.12, .84), lens=42)


def _front(y, x0, cols, rows, mw, mh, ww, wh_, z0, wall, stone, frame, glass, lit=(), T=.32, seed=0):
    """A street front: openings cut through the wall, stone surrounds, sashes set back, dark or lit glass."""
    warm = mat('room', (.55, .40, .24), .9); cur = cloth_mat((.62, .55, .44), .5)
    for r in range(rows):
        for c in range(cols):
            x = x0 + (c + .5) * mw; zb, zt = z0 + r * mh, z0 + (r + 1) * mh; a, b, p, q = x - ww / 2, x + ww / 2, zb + (mh - wh_) * .42, zb + (mh - wh_) * .42 + wh_
            for k in ((x - mw / 2, a, zb, zt), (b, x + mw / 2, zb, zt), (a, b, zb, p), (a, b, q, zt)): bb(k[0], k[1], y, y + T, k[2], k[3], wall)
            for k in ((a - .13, a, p, q), (b, b + .13, p, q)): bb(k[0], k[1], y - .035, y + .01, k[2], k[3], stone, .006)
            bb(a - .16, b + .16, y - .05, y + .01, q, q + .17, stone, .008); bb(a - .19, b + .19, y - .11, y + .02, p - .10, p, stone, .010)
            for k in ((a, a + .06, p, q), (b - .06, b, p, q), (x - .032, x + .032, p, q), (a, b, p, p + .07), (a, b, q - .06, q), (a, b, p + wh_ * .64, p + wh_ * .64 + .05)): bb(k[0], k[1], y + .15, y + .20, k[2], k[3], frame, .004)
            if (c, r) in lit:
                bb(a - .6, b + .6, y + 2.6, y + 2.65, p - .6, q + .6, warm); bb(a - .6, b + .6, y + T, y + 2.6, q + .55, q + .6, warm); point((x + .3, y + 1.3, q - .15), 95, (1, .62, .32), .08, 'win'); curtain((a - .02, y + .27), (a + ww * .26, y + .27), p, q, cur, folds=4, depth=.03, seed=seed + c); curtain((b - ww * .26, y + .27), (b + .02, y + .27), p, q, cur, folds=4, depth=.03, seed=seed + c + 9)
            else: bb(a, b, y + .175, y + .18, p, q, glass)
    x1 = x0 + cols * mw
    for r in range(1, rows + 1): bb(x0 - .04, x1, y - .06, y + .01, z0 + r * mh - .10, z0 + r * mh + .04, stone, .01)
def corner():
    """A wet corner at night. Headlights are three separate light groups, so they can sweep past."""
    reset(); m = texmat('asphalt_02', .22, tint=(.55, .57, .62), val=.45, rough_mul=.30, bump=1.2); bb(-16, 16, -14, 30, -.2, 0, m)
    pave = texmat('concrete_wall_006', .3, val=.5, rough_mul=.4); br = texmat('painted_plaster_wall', .3, tint=(.50, .48, .46), sat=.3, val=.6); br2 = texmat('painted_plaster_wall', .3, tint=(.36, .38, .42), sat=.3, val=.5, name='far') if False else br
    st = texmat('concrete_wall_006', .6, tint=(.62, .60, .56), val=.6, bump=.4); fr = mat('frame', (.30, .30, .29), .45); gl = mat('dkglass', (.008, .010, .014), .06, coat=1)
    bb(1.6, 11.5, 1.8, 14, 0, .13, pave, .02); bb(-12, -4.6, 3.0, 26, 0, .13, pave, .02); bb(-12, 12, 22.4, 27, 0, .13, pave, .02)
    _front(3.2, 3.0, 4, 3, 2.05, 3.0, 1.02, 1.75, .55, br, st, fr, gl, lit={(1, 1)}, seed=1); bb(3.0, 11.2, 3.2, 3.52, .13, .56, st, .01); bb(2.96, 3.0, 3.16, 14, .13, .62, st, .01); bb(3.0, 3.3, 3.52, 14, 0, 9.55, br)
    bb(-12, -5.5, 4.0, 22, 0, 9.5, br); bb(-5.5, -5.46, 3.96, 22, .13, .6, st, .01)
    _front(24, -12.3, 11, 3, 2.2, 3.1, 1.05, 1.8, .5, br, st, fr, gl, lit={(4, 1), (6, 2)}, seed=5); bb(-12.3, 12, 24, 24.3, 0, .5, st)
    ph('street_lamp_01', (2.1, 2.5, .13), rz=200, scale=1.25); point((2.1, 2.18, 4.25), 620, (1, .58, .26), .10, 'lamp'); bpy.ops.mesh.primitive_uv_sphere_add(radius=.075, location=(2.1, 2.26, 4.42)); bpy.context.object.data.materials.append(mat('bulb', (0, 0, 0), 1, emit=(1, .62, .30), estr=40)); bpy.context.object.lightgroup = group('lamp')
    for k, (x, y, tx, ty) in enumerate(((-9, 13, -2, 3), (-4.0, 13, 1.5, 2), (-1.5, 11, 6, -4))):
        for d in (-.6, .6): spot((x + d, y, .65), (tx + d, ty, .1), 900, 52, .9, (.86, .93, 1), .08, f'h{k}')
    area((-6, -8, 10), (0, 3, 0), 7, 620, NIGHT, 'night'); point((-2.0, 20.5, 4.2), 420, (1, .58, .26), .12, 'lamp'); camera((-1.5, -6.2, 1.05), (.9, 4, 2.25), lens=28)


def coffee():
    """Somebody else's way of making coffee: a paper cone, a glass jug, a window."""
    reset(); bb(-1.5, 1.5, -.8, .7, -.05, 0, texmat('oak_veneer_01', .8, tint=(.68, .56, .44), val=.8, rough_mul=.7, coat=.1)); pl = texmat('beige_wall_001', .45, tint=(.60, .64, .64), sat=.25, val=.9, bump=.5); bb(-3, 3, 1.6, 1.7, -1, 2.5, pl)
    g = mat('glass', (1, 1, 1), 0, trans=1); cof = mat('cof', (.09, .022, .006), 0, trans=.85, ior=1.34); ch = mat('china', (.76, .74, .70), .2, coat=.5); w = mat('wd', (.33, .17, .07), .45)
    lathe([(0, 0), (.062, 0), (.066, .008), (.064, .045), (.028, .095), (.026, .105), (.060, .175), (.058, .175), (.0245, .105), (.0262, .093), (.062, .043), (.063, .010), (0, .008)], g, (0, 0, 0)); lathe([(0, .0085), (.0625, .0105), (.0618, .040), (.0605, .047), (0, .047)], cof, (0, 0, 0))
    lathe([(.0275, .083), (.036, .083), (.036, .118), (.0275, .118), (.0275, .083)], w, (0, 0, 0)); lathe([(.004, .112), (.063, .196), (.0622, .1965), (.003, .1135)], mat('filt', (.72, .68, .60), .95), (0, 0, 0)); lathe([(0, .175), (.0466, .175), (0, .1755)], mat('gr', (.035, .014, .006), .9), (0, 0, 0))
    cup((.19, -.06, .002), ch, rz=.5); ph('wooden_bowl_01', (-.36, .18, 0), scale=.75); ph('food_pears_asian_01', (-.36, .16, .03)); None
    area((-1.7, .55, .95), (0, 0, .08), .9, 34, (.88, .94, 1), 'day', size_y=1.0); area((1.4, -1.0, .8), (0, 0, .1), .6, 1.6, (1, .8, .6), 'fill')
    camera((.06, -.78, .185), (.055, .05, .098), lens=50, fstop=3.2, focus=.79)


def keys():
    """Two hooks. Two sets of keys. One wall."""
    reset(); bb(-2, 2, 0, .1, -2, 2, texmat('beige_wall_001', .5, tint=(.58, .62, .61), sat=.25, val=.9, bump=.9)); br = mat('br', (.62, .42, .17), .3, 1); st = mat('st', (.55, .56, .58), .25, 1); wh = WHITE(); bb(-.30, .30, -.018, 0, .0, .055, wh, .003)
    def key(x, z, m, rz, kind, y=-.03):
        e = link(bpy.data.objects.new('k', None)); P = []
        if kind == 0:
            bpy.ops.mesh.primitive_torus_add(location=(0, 0, -.012), rotation=(math.pi / 2, 0, 0), major_radius=.0095, minor_radius=.0024, major_segments=48); P.append(bpy.context.object); P[-1].data.materials.append(m)
            P.append(cyl((0, 0, -.045), .0026, .048, m)); P.append(bb(0, .011, -.0013, .0013, -.066, -.052, m, .0005)); P.append(bb(.004, .008, -.0014, .0014, -.063, -.058, mat('d', (.02, .02, .02), .8)))
        else:
            P.append(cyl((0, 0, -.012), .0115, .0022, m, rot=(math.pi / 2, 0, 0), bevel=.0004)); P.append(bb(-.004, .004, -.0011, .0011, -.052, -.02, m, .0004))
            for i in range(5): P.append(bb(.003, .0055 + .001 * (i * 7 % 3), -.0010, .0010, -.050 + i * .0056, -.0475 + i * .0056, m))
        for p in P: p.parent = e
        e.location = (x, y, z); e.rotation_euler = (0, rz, rz * .4); return e
    for x, K in ((-.13, ((0, br, .05), (1, st, -.22), (1, br, .24))), (.13, ((1, st, .10), (0, st, -.18)))):
        cyl((x, -.022, .026), .003, .045, br, rot=(math.pi / 2, 0, 0)); cyl((x, -.044, .026), .0055, .004, br, rot=(math.pi / 2, 0, 0), bevel=.001)
        bpy.ops.mesh.primitive_torus_add(location=(x, -.030, .012), rotation=(math.pi / 2, 0, .1), major_radius=.0135, minor_radius=.0009, major_segments=64); bpy.context.object.data.materials.append(st)
        for i, (kd, m, r) in enumerate(K): key(x + r * .02, .003, m, r, kd, -.024 - .005 * i)
    area((-.7, -.55, .35), (0, 0, -.02), .10, 2.6, (.86, .93, 1), 'a'); area((.75, -.5, .28), (0, 0, -.02), .10, 2.4, (1, .76, .48), 'b')
    camera((0, -.62, -.01), (0, 0, -.018), lens=62, fstop=5.6, focus=.59)


def door_light():
    """A closed door at night with light under it."""
    reset(); pl = texmat('beige_wall_001', .45, tint=(.60, .63, .62), sat=.25, val=.92, bump=.5); wh = WHITE(); fl = texmat('old_wood_floor', .42, tint=(.62, .54, .47), sat=.75, val=.8, rough_mul=.55, rot=math.pi / 2)
    bb(-3, 3, -5, 4, -.1, 0, fl); wall_x(0, -3, 3, 2.75, [(-.46, .46, 0, 2.18)], pl, base=wh, trim=wh); bb(-3, 3, -5, 4, 2.75, 2.8, mat('c', (.5, .5, .48), .9)); d = panel_door(.90, 2.150, m=wh); d.location = (-.45, .10, .022)
    bb(-3, 3, 4, 4.1, 0, 2.75, pl); bb(-3.1, -3, -5, 4, 0, 2.75, pl); bb(3, 3.1, -5, 4, 0, 2.75, pl)
    area((0, 2.2, .8), (0, 0, 0.0), 1.4, 260, (1, .64, .34), 'next', size_y=1.0); area((-2.7, -3.0, 2.2), (.2, 0, .6), .6, 26, NIGHT, 'night')
    coat((.92, -.08, 1.72)); hooks = mat('iron', (.03, .03, .03), .5, 1); bb(.70, 1.30, -.022, 0, 1.68, 1.76, wh, .004)
    for i in range(3): cyl((.80 + .2 * i, -.03, 1.72), .008, .07, hooks, rot=(math.pi / 2, 0, 0))
    camera((.12, -3.3, .80), (.08, 0, .62), lens=33)


def closing_door(angle):
    """A door, a wedge of light on the floor. Animated one frame at a time."""
    reset(); pl = texmat('beige_wall_001', .45, tint=(.60, .63, .62), sat=.25, val=.92, bump=.5); wh = WHITE(); fl = texmat('old_wood_floor', .42, tint=(.62, .54, .47), sat=.75, val=.8, rough_mul=.7, rot=math.pi / 2)
    bb(-3, 3, -5, 4, -.1, 0, fl); wall_x(0, -3, 3, 2.75, [(-.46, .46, 0, 2.18)], pl, base=wh, trim=wh); bb(-3, 3, -5, 4, 2.75, 2.8, mat('c', (.5, .5, .48), .9)); d = panel_door(.90, 2.150, m=wh); d.location = (-.45, .10, .008); d.rotation_euler = (0, 0, math.radians(angle))
    bb(-3, 3, 4, 4.1, 0, 2.75, pl); bb(-3.1, -3, -5, 4, 0, 2.75, pl); bb(3, 3.1, -5, 4, 0, 2.75, pl)
    area((.9, 3.4, 1.7), (0, 0, .4), .5, 300, (1, .74, .46), 'next', size_y=.9); area((-2.7, -3.0, 2.2), (.2, 0, .6), .6, 16, NIGHT, 'night'); camera((-.55, -3.9, 1.32), (.10, 0, .92), lens=32)


def cabinet():
    """The dining room again. A steel filing cabinet against the panelling."""
    reset(); pan = texmat('dark_paneled_wood', .42, tint=(.62, .50, .40), val=.75, sat=.8)
    bb(-3.4, 3.4, 0, .1, 0, 2.6, pan); bb(-3.4, 3.4, -5, .1, -.1, 0, texmat('linoleum_brown', .5, tint=(.5, .45, .4), val=.7)); bb(-3.4, 3.4, -5, .1, 2.6, 2.7, mat('c', (.4, .38, .34), .9)); bb(3.0, 3.1, -5, 0, 0, 2.6, pan); bb(-3.1, -3.0, -5, 0, 0, 2.6, pan)
    en = mat('enamel', (.155, .170, .150), .34, coat=.25); ed = mat('gap', (.012, .012, .012), .9); st = mat('steel', (.42, .41, .39), .28, 1); cx, y0, y1 = .42, -.66, -.02
    bb(cx - .235, cx + .235, y0 + .02, y1, .0, 1.33, en, .006); bb(cx - .222, cx + .222, y0 + .016, y0 + .03, .06, 1.30, ed)
    for i in range(4):
        z = .065 + i * .309; o = 0; bb(cx - .218, cx + .218, y0 - .006 - o, y0 + .024, z, z + .300, en, .005); bb(cx - .055, cx + .055, y0 - .030 - o, y0 - .024 - o, z + .118, z + .136, st, .003)
        for s in (-.05, .05): bb(cx + s - .005, cx + s + .005, y0 - .028 - o, y0 - .004 - o, z + .120, z + .134, st, .001)
        bb(cx - .042, cx + .042, y0 - .0085 - o, y0 - .005 - o, z + .195, z + .237, st, .001); bb(cx - .036, cx + .036, y0 - .0092 - o, y0 - .006 - o, z + .200, z + .232, mat('lab', (.62, .58, .48), .9))
    cyl((cx + .185, y0 - .010, 1.255), .009, .012, st, rot=(math.pi / 2, 0, 0), bevel=.001)
    ph('dining_chair_02', (-.62, -.62, 0), rz=196, dark=(.6, .8)); ph('dining_table', (-1.35, -1.75, 0), rz=0, dark=(.6, .8)); ph('ceramic_vase_01', (cx + .06, -.32, 1.33), scale=.62, dark=(.5, .6)); ph('hanging_picture_frame_03', (-.86, -.03, 1.25), dark=(.18, .5))
    area((-2.9, -2.6, 1.7), (.5, -.4, .7), .9, 60, DAY, 'day', size_y=1.3); point((-1.2, -1.6, 1.62), 16, (1, .60, .28), .05, 'lamp'); area((2.6, -4.4, 2.2), (0, -1, .6), .8, 8, NIGHT, 'night')
    camera((.02, -3.35, 1.12), (.20, -.3, .88), lens=38)


def hotel_paper():
    """The same desk, closer to the page."""
    hotel_desk(); camera((-.03, -.47, .33), (-.075, -.125, .0), lens=50, fstop=4, focus=.47)


def everett_wide():
    """The same table from across the room, and the chair behind it."""
    everett_table(); camera((.16, -4.15, 1.30), (.02, -1.2, 1.05), lens=33)
