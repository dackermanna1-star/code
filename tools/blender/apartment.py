"""The apartment. 9C, a rainy evening. Run through bake.py."""
import random
from kit import *
random.seed(7); PI = math.pi; H = 2.7
WARM = (1.0, .72, .46); WARMER = (1.0, .62, .34); DUSK = (.42, .55, 1.0)

def materials():
    mat('paint', (.80, .765, .71), .85, tex='white_plaster_02', size=1.6, bump_only=True, nor=.25)
    mat('green', (.105, .165, .145), .8, tex='white_plaster_02', size=1.6, bump_only=True, nor=.25)
    mat('ceiling', (.86, .84, .80), .9); mat('trim', (.84, .81, .76), .45); mat('floor', (.6, .45, .3), .42, tex='herringbone_parquet', size=2.0, tint=(.80, .70, .60), nor=.6)
    mat('carpet', (.17, .16, .19), .95, tex='knitted_fleece', size=.8, tint=(.24, .22, .26)); mat('landing', (.52, .50, .46), .85)
    mat('door', (.75, .72, .67), .4); mat('frontdoor', (.10, .14, .17), .38); mat('brass', (.80, .60, .32), .28, 1.); mat('steel', (.62, .62, .63), .3, 1.); mat('blackmetal', (.035, .035, .04), .45, .6)
    mat('sofa', (.3, .3, .3), .92, tex='rough_linen', size=.55, tint=(.46, .43, .40), nor=1.3); mat('throw', (.7, .4, .2), .95, tex='knitted_fleece', size=.5, tint=(.78, .34, .16))
    mat('pillowA', (.7, .5, .2), .9, tex='rough_linen', size=.5, tint=(.85, .42, .13)); mat('pillowB', (.8, .8, .75), .9, tex='rough_linen', size=.5, tint=(.92, .87, .78))
    mat('rug', (.7, .65, .6), .97, tex='rug_wool', size=3.3, nor=.8); mat('rugedge', (.42, .36, .28), .95); mat('runner', (.33, .12, .09), .95, tex='quatrefoil_jacquard_fabric', size=1.1, tint=(.42, .34, .32))
    mat('walnut', (.35, .2, .12), .45, tex='black_walnut_veneer_01', size=1.4); mat('oak', (.6, .45, .3), .5, tex='oak_veneer_01', size=1.2)
    mat('cab', (.055, .10, .115), .42); mat('counter', (.85, .84, .82), .16, tex='marble_01', size=1.8, nor=.1); mat('tiles', (.85, .85, .82), .2, tex='long_white_tiles', size=1.4)
    mat('linen', (.8, .78, .72), .95, tex='rough_linen', size=.7, tint=(.80, .76, .69)); mat('black', (.012, .012, .014), .25); mat('screen', (.006, .006, .008), .08); mat('white', (.86, .85, .83), .35); mat('ceramic', (.82, .80, .76), .25)
    mat('shade', (.95, .85, .7), .8, emit=(*WARM, 5.)); mat('shadeglass', (1, .95, .88), .4, emit=(1, .80, .58, 9.)); mat('led', (1, .9, .8), .5, emit=(1, .80, .60, 12.)); mat('downlight', (1, .95, .9), .4, emit=(1, .82, .62, 16.))
    mat('vinyl', (.015, .015, .017), .22); mat('paper', (.93, .90, .84), .8); mat('leatherbrown', (.35, .2, .1), .5, tex='brown_leather', size=.6); mat('coatA', (.09, .09, .11), .95, tex='rough_linen', size=.3, tint=(.10, .11, .14)); mat('coatB', (.5, .3, .2), .95, tex='wool_boucle', size=.4, tint=(.62, .42, .24))
    mat('mirror', (.9, .9, .9), .03, 1.); mat('glass', (.75, .85, .9), .03, alpha=.10); mat('candle', (.93, .88, .76), .6); mat('wax', (.9, .85, .7), .6); mat('yellow', (.86, .70, .30), .85)

def shell():
    P, G, C = MATS['paint'], MATS['green'], MATS['ceiling']; T = MATS['trim']
    # floors / ceilings
    def fl(n, x0, y0, x1, y1, m, z=0): quad(n, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)
    def ce(n, x0, y0, x1, y1, z=H): quad(n, [(x0, y0, z), (x0, y1, z), (x1, y1, z), (x1, y0, z)], C)
    fl('floor_main', 0, 0, 10.6, 5.4, MATS['floor']); fl('floor_hall', 4.6, -3.72, 6.2, 0, MATS['floor']); fl('floor_landing', 3.2, -6.0, 7.6, -3.72, MATS['carpet'])
    ce('ceil_main', 0, 0, 10.6, 5.4); ce('ceil_hall', 4.6, -3.72, 6.2, 0, 2.5); ce('ceil_landing', 3.2, -6.0, 7.6, -3.72, 2.5)
    J = T
    plane_wall('w_west', (0, 5.4), (0, 0), 0, H, P, [(5.4-4.7, 5.4-.9, .42, 2.42)], .22, J)       # living window y .9..4.7
    plane_wall('w_north_l', (6.2, 5.4), (0, 5.4), 0, H, G); plane_wall('w_north_k', (10.6, 5.4), (6.2, 5.4), 0, H, P)
    plane_wall('w_east', (10.6, 0), (10.6, 5.4), 0, H, P, [(.45, 2.35, .85, 2.3)], .2, J)
    plane_wall('w_south_l', (0, 0), (4.6, 0), 0, H, P); plane_wall('w_south_lintel', (4.6, 0), (6.2, 0), 2.5, H, P); plane_wall('w_south_k', (6.2, 0), (10.6, 0), 0, H, P)
    plane_wall('h_west', (4.6, 0), (4.6, -3.6), 0, 2.5, P, [(1.0, 1.82, 0, 2.05)], .10, J)            # little room  y -1.0..-1.82
    plane_wall('h_east', (6.2, -3.6), (6.2, 0), 0, 2.5, P, [(1.9, 2.72, 0, 2.05), (.35, 1.17, 0, 2.05)], .10, J)   # bathroom y -1.7..-.88 ; bedroom y -3.25..-2.43
    plane_wall('h_south', (4.6, -3.6), (6.2, -3.6), 0, 2.5, P, [(.35, 1.27, 0, 2.08)], .12, J)          # front door x 4.95..5.87
    plane_wall('l_north', (7.6, -3.72), (3.2, -3.72), 0, 2.5, MATS['landing'], [(7.6-5.87, 7.6-4.95, 0, 2.08)], 0, J)
    plane_wall('l_west', (3.2, -3.72), (3.2, -6.0), 0, 2.5, MATS['landing']); plane_wall('l_south', (3.2, -6.0), (7.6, -6.0), 0, 2.5, MATS['landing'], [(1.7, 2.7, 0, 2.1)], .1, MATS['steel']); plane_wall('l_east', (7.6, -6.0), (7.6, -3.72), 0, 2.5, MATS['landing'])
    # beam between living and kitchen
    box('beam', (.24, 5.4, .22), (6.2, 2.7, H - .22), P, 0, bake='A', skip=('+z', '+y', '-y'))
    # skirting
    def sk(a, b):
        a, b = Vector((*a, 0)), Vector((*b, 0)); d = (b - a); L = d.length; n = Vector((-d.y, d.x, 0)) / L; c = (a + b) / 2 + n * .007
        box('skirt', (L, .014, .09), (c.x, c.y, 0), T, .003, 1, bake='A', rot=(0, 0, math.atan2(d.y, d.x)), skip=('-z',))
    for a, b in [((0, 5.4), (0, 0)), ((6.5, 5.4), (0, 5.4)), ((0, 0), (4.6, 0)), ((6.2, 0), (10.6, 0)), ((10.6, 0), (10.6, 3.3)), ((4.6, 0), (4.6, -.94)), ((4.6, -1.88), (4.6, -3.6)), ((6.2, -2.37), (6.2, -1.76)), ((6.2, -.82), (6.2, 0)), ((6.2, -3.6), (6.2, -3.31))]: sk(a, b)
    # door casings
    def casing(axis, x, y0, y1, h, side):
        for y in (y0 - .035, y1 + .035): box('case', (.018, .07, h + .07) if axis == 'x' else (.07, .018, h + .07), (x + side * .009, y, 0) if axis == 'x' else (y, x + side * .009, 0), T, .004, 1, bake='A')
        box('case', (.018, y1 - y0, .07) if axis == 'x' else (y1 - y0, .018, .07), (x + side * .009, (y0 + y1) / 2, h) if axis == 'x' else ((y0 + y1) / 2, x + side * .009, h), T, .004, 1, bake='A')
    casing('x', 4.6, -1.82, -1.0, 2.05, 1); casing('x', 6.2, -1.7, -.88, 2.05, -1); casing('x', 6.2, -3.25, -2.43, 2.05, -1); casing('y', -3.6, 4.95, 5.87, 2.08, 1); casing('y', -3.72, 4.95, 5.87, 2.08, -1)
    # closed inner doors
    def leaf(name, w, h, m, loc, rot, bake='A'):
        o = box(name, (w - .008, .04, h - .01), (0, 0, .005), m, .003, 1, bake=bake); parts = [o]
        for z0, z1 in ((.18, .92), (1.06, h - .16)):
            for s in (-1, 1): parts.append(box(name + '_p', (w - .26, .008, z1 - z0), (0, s * .021, z0), m, .006, 2, bake=bake))
        for s in (-1, 1): parts += [cyl(name + '_h', .024, .012, (w / 2 - .07, s * .026, 1.0), MATS['brass'], bake='V', rot=(PI / 2, 0, 0)), box(name + '_h', (.11, .014, .016), (w / 2 - .115, s * .052, .992), MATS['brass'], .005, 2, bake='V'), cyl(name + '_h', .008, .05, (w / 2 - .07, s * .05 if s < 0 else s * .02 + .0, 1.0), MATS['brass'], bake='V', rot=(-PI / 2, 0, 0))]
        M = Matrix.Translation(loc) @ Matrix.Rotation(rot, 4, 'Z')
        for p in parts: p.matrix_world = M @ p.matrix_world
        return parts
    leaf('door_little', .82, 2.05, MATS['door'], (4.55, -1.41, 0), PI / 2); leaf('door_bath', .82, 2.05, MATS['door'], (6.25, -1.29, 0), PI / 2); leaf('door_bed', .82, 2.05, MATS['door'], (6.25, -2.84, 0), PI / 2)
    fd = leaf('FRONTDOOR', .92, 2.08, MATS['frontdoor'], (0, 0, 0), 0, bake='V')    # separate moving part, hinge added in bake.py
    fd.append(cyl('FRONTDOOR_peep', .012, .05, (0, .025, 1.52), MATS['brass'], bake='V', rot=(PI / 2, 0, 0)))
    for p in fd: p['move'] = 'frontdoor'; p.matrix_world = Matrix.Translation((.46, 0, 0)) @ p.matrix_world
    # elevator
    for s in (-1, 1): box('lift', (.5, .03, 2.1), (5.4 + s * .25, -6.06, 0), MATS['steel'], .002, 1, bake='A')
    # windows
    def window(axis, x, y0, y1, z0, z1, n, side):
        f = MATS['blackmetal']; W = y1 - y0
        def bar(w, h, c, z): box('win', (.05, w, h) if axis == 'x' else (w, .05, h), (x, c, z), f, .004, 1, bake='B')
        bar(W, .05, (y0 + y1) / 2, z0); bar(W, .05, (y0 + y1) / 2, z1 - .05)
        for i in range(n + 1): bar(.05 if i % n else .06, z1 - z0, y0 + W * i / n + (.03 if i == 0 else -.03 if i == n else 0), z0)
        box('sill', (.26, W + .1, .035), (x + side * .16, (y0 + y1) / 2, z0 - .035), T, .006, 2, bake='A')
    window('x', -.16, .9, 4.7, .42, 2.42, 4, 1); window('x', 10.74, .45, 2.35, .85, 2.3, 2, -1)
    # curtains
    def curtain(y0, y1, x, z0, z1, amp=.045, waves=7, seed=0, sgn=1):
        bm = bmesh.new(); nx, nz = waves * 10, 14; g = []
        for j in range(nz + 1):
            row = []; t = j / nz; pinch = 1 - .10 * math.sin(t * PI)
            for i in range(nx + 1):
                s = i / nx; yy = (y0 + y1) / 2 + (s - .5) * (y1 - y0) * pinch; ph_ = s * waves * 2 * PI + .5 * math.sin(seed + s * 5)
                row.append(bm.verts.new((x + sgn * (amp * (1 - .3 * t) * math.sin(ph_) + .012 * noise.noise((s * 6, t * 3, seed))), yy, z0 + (z1 - z0) * t)))
            g.append(row)
        uv = bm.loops.layers.uv.new('UVMap')
        for j in range(nz):
            for i in range(nx): bm.faces.new((g[j][i], g[j][i+1], g[j+1][i+1], g[j+1][i]))
        o = finish(bm, 'curtain', MATS['linen'], 'V', smooth=True, box=False)
        for l in o.data.loops: v = o.data.vertices[l.vertex_index].co; o.data.uv_layers['UVMap'].data[l.index].uv = (v.y * 2.2, v.z / .7)
    curtain(4.55, 5.2, .10, .02, 2.52, seed=1); curtain(.30, 1.0, .10, .02, 2.52, seed=4)
    tube('rod', [(.1, .2, 2.55), (.1, 2.7, 2.55), (.1, 5.3, 2.55)], .011, MATS['blackmetal'])

def living():
    M = MATS
    quad('rug', [(.9, 1.175, .013), (4.2, 1.175, .013), (4.2, 3.525, .013), (.9, 3.525, .013)], M['rug'], uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); box('rug2', (3.36, 2.41, .011), (2.55, 2.35, 0), M['rugedge'], 0, bake='A', skip=('-z',))
    # sofa, back to the south wall
    S = M['sofa']; x, y = 2.45, .64
    box('sofa_base', (2.12, .86, .20), (x, y, .11), S, .03, 3)
    for s in (-1, 1): cushion('sofa_arm', (.20, .94, .50), (x + s * 1.12, y, .10), S, .055, .008, seed=s)
    cushion('sofa_back', (2.10, .22, .60), (x, y - .36, .22), S, .07, .01, seed=3)
    for i, s in enumerate((-1, 1)):
        cushion('sofa_seat', (1.02, .70, .17), (x + s * .515, y + .09, .30), S, .055, .022, seed=10 + i); cushion('sofa_bc', (.98, .20, .44), (x + s * .515, y - .20, .46), S, .075, .03, rot=(math.radians(13), 0, 0), seed=20 + i)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl('leg', .018, .11, (x + sx * 1.0, y + sy * .36, 0), M['walnut'])
    cushion('pillow', (.46, .13, .44), (x - .78, y + .06, .485), M['pillowA'], .06, .05, rot=(math.radians(22), math.radians(9), math.radians(-14)), n=9, seed=31); cushion('pillow', (.42, .12, .42), (x + .80, y + .05, .485), M['pillowB'], .055, .05, rot=(math.radians(20), math.radians(-7), math.radians(13)), n=9, seed=32)
    # throw over the right arm
    bm = bmesh.new(); g = []
    prof = [(-.13, .18), (-.125, .40), (-.115, .58), (-.06, .625), (.06, .625), (.115, .58), (.125, .42), (.13, .24)]
    for j in range(13):
        yy = -.24 + .48 * j / 12; g.append([bm.verts.new((px * 1.02 + .008 * noise.noise((k * .7, j * .9, 2)), yy + .02 * noise.noise((k * .5, 3, j * .3)), pz + .012 * noise.noise((k, j * .5, 5)) - (.05 * abs(noise.noise((j * .35, 0, 0))) if k in (0, 7) else 0))) for k, (px, pz) in enumerate(prof)])
    for a, b in zip(g, g[1:]):
        for k in range(7): bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True, smooth=.5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, 'throw', M['throw'], 'B', smooth=True, loc=(x + 1.12, y + .12, .01))
    ph('modern_coffee_table_01', (2.5, 2.2, .012), PI / 2, 1.0); ph('modern_arm_chair_01', (4.52, 2.55, 0), math.radians(-78)); ph('mid_century_lounge_chair', (.98, 3.55, 0), math.radians(142 - 0))
    ph('side_table_01', (4.02, .52, 0), 0, .95)
    # table lamp
    lathe('lampbase', [(0, 0), (.075, 0), (.08, .015), (.05, .03), (.085, .12), (.09, .18), (.06, .26), (.018, .30), (.012, .36)], (4.02, .46, .525), M['ceramic']); lathe('lampshade', [(.10, .56), (.155, .34)], (4.02, .46, .525), M['shade'], bake='N')
    # floor lamp by the window
    cyl('fl_base', .14, .02, (.46, .42, 0), M['brass'], 32); tube('fl_pole', [(.46, .42, .02), (.46, .42, .8), (.46, .42, 1.52)], .010, M['brass']); lathe('fl_shade', [(.13, 1.78), (.22, 1.44)], (.46, .42, 0), M['shade'], bake='N')
    # media wall
    ph('modern_wooden_cabinet', (2.45, 5.12, 0), 0, 1.0); box('tv', (1.32, .035, .76), (2.62, 5.37, .98), M['black'], .006, 2); quad('tv_screen', [(1.975, 5.349, .995), (3.265, 5.349, .995), (3.265, 5.349, 1.725), (1.975, 5.349, 1.725)], M['screen'], bake='B')
    # record player
    box('rp_body', (.44, .35, .09), (1.62, 5.10, .68), M['walnut'], .006); cyl('rp_platter', .148, .012, (1.58, 5.10, .772), M['steel'], 40); o = cyl('RECORD', .150, .004, (0, 0, 0), M['vinyl'], 48, bake='V'); o['move'] = 'record'
    tube('rp_arm', [(1.79, 5.22, .80), (1.79, 5.12, .803), (1.77, 5.02, .80), (1.70, 4.985, .792)], .004, M['steel'], 6); cyl('rp_pivot', .016, .03, (1.79, 5.22, .77), M['steel'], 16)
    for i in range(16): box('lp', (.0045 + random.random() * .003, .312, .312), (1.27 + i * .0065 - .06, 5.13, .68), mat('lp%d' % (i % 5), [(.55, .12, .08), (.09, .16, .28), (.75, .62, .4), (.08, .08, .08), (.3, .4, .32)][i % 5], .5), 0, rot=(0, math.radians(4), 0))
    ph('ceramic_vase_01', (3.42, 5.13, .68), .4); ph('mantel_clock_01', (2.35, 5.08, .68), 0, 1.0, decimate=.35); ph('standing_picture_frame_01', (3.12, 5.02, .68), math.radians(-72), tag='WEDDING', bake='B')
    # bookcase
    ph('drawer_cabinet', (4.98, 5.13, 0), 0, 1.0, decimate=.5)
    BC = [(.42, .10, .08), (.10, .17, .22), (.72, .64, .5), (.16, .26, .2), (.78, .74, .68), (.6, .38, .14), (.06, .06, .07), (.35, .2, .25), (.55, .58, .6)]
    def books(x0, x1, z, y, hmax=.25):
        x = x0
        while x < x1 - .02:
            w = random.uniform(.014, .042); h = random.uniform(.17, hmax); d = random.uniform(.12, .17); c = random.randrange(len(BC)); lean = 0
            box('book', (w, d, h), (x + w / 2, y + .02 - (.17 - d) / 2, z), mat('bk%d' % c, BC[c], .7), .002, 1, rot=(0, math.radians(lean), 0)); x += w + random.choice([0, .001, .001, .002])
    for z, a, b in ((1.105, 4.50, 4.92), (1.40, 4.72, 5.46), (1.70, 4.50, 5.05)): books(a, b, z, 5.16)
    ph('Camera_01', (5.22, 5.03, 1.105), math.radians(24), 1., decimate=.35, tag='CAMERA'); ph('bronze_whale_statue', (5.28, 5.12, 1.70), .3, .17); ph('ceramic_vase_04', (4.56, 5.12, 1.40), 0, .7); ph('standing_picture_frame_02', (5.42, 5.05, 1.105), math.radians(-105), .8, tag='PARENTS')
    ph('potted_plant_01', (.52, 4.92, 0), .5, 1.0, bake='V', decimate=lambda n: .22 if 'pebbles' in n else .45 if 'leaves' in n else .5)
    # chess mid-game on the side table by the lounge chair
    ph('side_table_tall_01', (.45, 2.55, 0), 0, .8)
    drop = ['pawn_black_04', 'pawn_white_05', 'knight_white_02', 'bishop_black_01']
    ph('chess_set', (.45, 2.55, .612), .12, .62, bake='V', decimate=.22, drop=drop)
    # prints
    def frame(name, x, z, w, h, wall_y, m='blackmetal', d=.025, img=None, s=-1):
        t = .018; f = M[m]
        for dx, dz, ww, hh in ((0, h / 2 - t / 2, w, t), (0, -h / 2 + t / 2, w, t), (-w / 2 + t / 2, 0, t, h - 2 * t), (w / 2 - t / 2, 0, t, h - 2 * t)): box(name + '_f', (ww, d, hh), (x + dx, wall_y + s * d / 2, z + dz - hh / 2), f, .002, 1)
        x0, x1 = x - w / 2 + t, x + w / 2 - t; z0, z1 = z - h / 2 + t, z + h / 2 - t; yy = wall_y + s * .012
        p = [(x0, yy, z0), (x1, yy, z0), (x1, yy, z1), (x0, yy, z1)]; u = [(0, 0), (1, 0), (1, 1), (0, 1)]
        if s > 0: p = [(x1, yy, z0), (x0, yy, z0), (x0, yy, z1), (x1, yy, z1)]
        quad(name, p, mat('img:' + name, (.8, .8, .8), .5), bake='B', uv=u)
    frame('PRINT_BIG', 2.45, 1.62, 1.35, .9, 0, s=1); frame('PRINT_A', .62, 1.66, .42, .56, 5.4); frame('PRINT_B', .62 + .52, 1.66, .42, .56, 5.4)
    # coffee table things
    ph('wooden_bowl_02', (2.62, 2.08, .40), 0, 1.5); box('mag', (.21, .28, .008), (2.22, 2.02, .402), mat('mag1', (.72, .28, .2), .4), 0, rot=(0, 0, .2)); box('mag', (.21, .28, .006), (2.215, 2.03, .410), mat('mag2', (.85, .83, .78), .4), 0, rot=(0, 0, -.12))
    lathe('candle_glass', [(.034, 0), (.038, .004), (.038, .07)], (2.88, 2.30, .40), M['wax'], 20)
    # ceiling fixtures (the actual lights are listed in lights())
    for x_, y_ in ((2.5, 2.3), (1.1, 1.1), (3.9, 3.9)): cyl('dl', .05, .012, (x_, y_, H - .012), M['downlight'], 24, bake='N'); lathe('dlr', [(.05, 0), (.062, 0), (.064, .012)], (x_, y_, H - .012), M['trim'], bake='V')

def kitchen():
    M = MATS; C, W = M['cab'], M['counter']
    def cab(x0, x1, y0, y1, z0, z1, n, face, handles=True):
        """Cabinet run with n doors on `face` ('-y' or '-x')."""
        box('carcass', (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, z0), C, .002, 1)
        for i in range(n):
            if face == '-y': w = (x1 - x0) / n; c = x0 + w * (i + .5); box('cdoor', (w - .005, .018, z1 - z0 - .006), (c, y0 - .010, z0 + .003), C, .003, 1); 
            else: w = (y1 - y0) / n; c = y0 + w * (i + .5); box('cdoor', (.018, w - .005, z1 - z0 - .006), (x0 - .010, c, z0 + .003), C, .003, 1)
            if handles:
                zz = z1 - .06 if z0 < .5 else z0 + .05
                if face == '-y': box('chandle', (.14, .012, .010), (c, y0 - .040, zz), M['brass'], .004, 2)
                else: box('chandle', (.012, .14, .010), (x0 - .040, c, zz), M['brass'], .004, 2)
    # tall unit + fridge
    box('fridge', (.72, .66, 2.12), (6.92, 5.06, .02), M['steel'], .012, 3); box('fr_split', (.725, .005, .008), (6.92, 4.728, .80), M['black'], 0)
    for z in (.42, 1.25): box('fr_h', (.018, .03, .46 if z > 1 else .30), (6.63, 4.70, z), M['blackmetal'], .006, 2)
    cab(7.32, 8.22, 4.82, 5.4, .1, .88, 2, '-y'); cab(8.84, 10.0, 4.82, 5.4, .1, .88, 2, '-y'); cab(10.02, 10.6, 3.35, 5.4, .1, .88, 3, '-x')
    box('kick', (3.3, .5, .1), (8.95, 5.12, 0), M['black'], 0); box('kick', (.5, 2.0, .1), (10.33, 4.35, 0), M['black'], 0)
    box('oven', (.6, .56, .78), (8.53, 5.10, .1), M['black'], .004, 1); box('oven_g', (.50, .012, .40), (8.53, 4.815, .22), M['screen'], .004, 1); tube('oven_h', [(8.28, 4.78, .68), (8.53, 4.775, .68), (8.78, 4.78, .68)], .009, M['steel'])
    for i in range(4): cyl('knob', .017, .02, (8.35 + i * .12, 4.80, .79), M['steel'], 16, rot=(PI / 2, 0, 0))
    box('ct1', (3.28, .62, .035), (8.96, 5.09, .88), W, .004, 2); box('ct2', (.62, 1.46, .035), (10.29, 4.05, .88), W, .004, 2)
    box('hob', (.58, .50, .006), (8.53, 5.08, .915), M['screen'], .002, 1); box('sink', (.50, .38, .004), (9.45, 5.08, .915), M['steel'], .02, 2, skip=('-z',)); box('sinkhole', (.44, .32, .003), (9.45, 5.08, .918), mat('sinkdark', (.14, .14, .145), .35, .9), .01, 2)
    tube('tap', [(9.45, 5.30, .915), (9.45, 5.30, 1.12), (9.45, 5.28, 1.27), (9.45, 5.16, 1.29), (9.45, 5.10, 1.24), (9.45, 5.10, 1.17)], .011, M['brass'])
    plane_wall('splash', (10.6, 5.394), (7.28, 5.394), .915, 1.46, M['tiles'], bake='A'); plane_wall('splash2', (10.594, 3.32), (10.594, 5.4), .915, 1.46, M['tiles'], bake='A')
    cab(7.32, 8.22, 5.05, 5.4, 1.46, 2.2, 2, '-y'); cab(8.84, 10.0, 5.05, 5.4, 1.46, 2.2, 2, '-y'); box('hood', (.6, .36, .10), (8.53, 5.21, 1.62), M['steel'], .004, 1); box('hood2', (.26, .26, .98), (8.53, 5.26, 1.72), M['steel'], .003, 1)
    box('oshelf', (.24, 1.6, .03), (10.47, 4.15, 1.50), M['walnut'], .003, 1); box('oshelf', (.24, 1.6, .03), (10.47, 4.15, 1.86), M['walnut'], .003, 1)
    for i in range(5): lathe('bowl', [(0, .004), (.03, .004), (.062, .035), (.07, .055), (.066, .055), (.05, .03), (0, .012)], (10.46, 3.62 + i * .19, 1.53), mat('bowl%d' % (i % 3), [(.75, .72, .66), (.2, .28, .3), (.6, .36, .22)][i % 3], .3), 20)
    ph('tea_set_01', (10.47, 4.2, 1.89), PI / 2, .8, bake='V', decimate=.3); ph('brass_pot_02', (8.66, 5.12, .92), .3, .8); ph('vintage_electric_kettle', (10.33, 4.45, .915), 2.2, .75, decimate=.5)
    ph('wooden_cutting_board', (9.92, 5.32, .93), (math.radians(100), 0, .1), 1.0); ph('potted_plant_04', (10.38, 3.52, .915), 0, .9, decimate=.6, bake='V')
    for i in range(3): lathe('jar', [(0, 0), (.045, 0), (.048, .01), (.048, .13), (.04, .15), (.04, .165), (0, .17)], (7.45 + i * .13, 5.25, .915), M['ceramic'], 20)
    # island
    box('island', (1.8, .68, .88), (8.45, 3.38, 0), C, .003, 1); box('island_top', (1.98, .92, .04), (8.45, 3.32, .88), W, .005, 2)
    for x in (8.02, 8.88): ph('bar_chair_round_01', (x, 2.74, 0), x, .90, decimate=.45, tag='stool')
    ph('wooden_bowl_02', (8.95, 3.46, .92), 0, 2.4, tag='FRUITBOWL')
    for i, (dx, dy, dz) in enumerate(((-.05, .0, .055), (.05, .03, .055), (.0, -.055, .057), (.01, .01, .115))): ph('lemon' if i % 2 else 'food_lime_01', (8.95 + dx, 3.46 + dy, .92 + dz - (.0 if i % 2 else .03)), i * 1.3, 1.0, bake='V', decimate=.25)
    o = box('LETTER', (.215, .152, .0016), (8.70, 3.46, .9205), M['paper'], 0, bake='B', rot=(0, 0, .25)); box('LETTER2', (.11, .22, .001), (8.72, 3.435, .9222), mat('env', (.86, .84, .80), .8), 0, bake='B', rot=(0, 0, -.55))
    ph('wine_bottles_01', (7.70, 3.50, .92), .6, 1., pick='bordeaux', bake='V', decimate=.5, tag='bottle_empty')
    # dining
    T = M['walnut']; box('dt_top', (1.75, .86, .032), (8.55, 1.12, .72), T, .006, 2)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe('dt_leg', [(.018, 0), (.030, .72)], (8.55 + sx * .76, 1.12 + sy * .33, 0), T, 16)
    box('dt_ap', (1.5, .02, .07), (8.55, .80, .65), T, .002, 1); box('dt_ap', (1.5, .02, .07), (8.55, 1.44, .65), T, .002, 1)
    for x, y, r in ((8.12, .50, PI), (8.98, .48, PI + .06), (8.10, 1.76, .05), (9.00, 1.80, -.16)): ph('dining_chair_02', (x, y, 0), r, .97, decimate=.16)
    ph('brass_candleholders', (8.72, 1.14, .752), .2, .8, pick='candleholder_02', bake='V', decimate=.5); ph('ceramic_vase_02', (8.30, 1.10, .752), 0, .8)
    # dried stems in the vase
    for i in range(9):
        a = i * 2.4; s = .05 + .03 * (i % 3); tube('stem', [(8.30, 1.10, .92), (8.30 + math.cos(a) * s, 1.10 + math.sin(a) * s, 1.12), (8.30 + math.cos(a) * s * 2.6, 1.10 + math.sin(a) * s * 2.6, 1.28 + .05 * (i % 4))], .0016, mat('straw', (.62, .48, .28), .9), 4, bake='V')
        lathe('head', [(0, 0), (.009, .015), (.010, .04), (0, .075)], (8.30 + math.cos(a) * s * 2.6, 1.10 + math.sin(a) * s * 2.6, 1.27 + .05 * (i % 4)), MATS['straw'], 7, bake='V')
    # dining pendant + island pendants
    ph('modern_ceiling_lamp_01', (8.55, 1.12, 1.55), 0, .98, bake='N')
    for x in (8.0, 8.9): tube('cord', [(x, 3.32, H), (x, 3.32, 2.4), (x, 3.32, 1.98)], .003, M['black'], 5, bake='V'); lathe('pend', [(.02, 1.98), (.03, 1.96), (.10, 1.80), (.11, 1.77)], (x, 3.32, 0), M['brass'], 28, bake='V'); lathe('pend_in', [(0, 1.80), (.075, 1.795)], (x, 3.32, 0), M['shadeglass'], 20, bake='N')
    box('led', (1.0, .02, .008), (7.78, 5.12, 1.45), M['led'], 0, bake='N'); box('led', (1.1, .02, .008), (9.42, 5.12, 1.45), M['led'], 0, bake='N')
    ph('wall_clock', (7.0, .005, 1.75), PI, 1.0, drop=('hand',))
    ph('hanging_picture_frame_01', (9.9, .005, 1.55), PI, .8)

def hall():
    M = MATS
    box('console', (.30, 1.0, .03), (4.77, -2.55, .80), M['walnut'], .004, 2); box('console', (.27, .95, .10), (4.77, -2.55, .70), M['walnut'], .003, 1)
    for y in (-3.0, -2.1): 
        for x in (4.66, 4.88): cyl('cleg', .010, .70, (x, y, 0), M['blackmetal'], 10)
    ph('ornate_mirror_01', (4.605, -2.55, 1.62), PI / 2, 1.15); lathe('keybowl', [(0, .004), (.04, .004), (.075, .03), (.085, .045), (.08, .045), (.05, .016), (0, .012)], (4.77, -2.30, .83), M['ceramic'], 24)
    lathe('hl_base', [(0, 0), (.05, 0), (.052, .012), (.012, .02), (.010, .22)], (4.77, -2.88, .83), M['brass'], 24); lathe('hl_shade', [(.065, .36), (.10, .21)], (4.77, -2.88, .83), M['shade'], 32, bake='N')
    # coats
    box('rail', (.022, .62, .07), (6.188, -.45, 1.70), M['walnut'], .004, 1)
    for i in range(4): cyl('hook', .008, .06, (6.18, -.21 - i * .16, 1.735), M['brass'], 10, rot=(0, -PI / 2, 0), bake='V')
    for i, (y, m, ln) in enumerate(((-.30, 'coatA', 1.02), (-.58, 'coatB', .86))):
        bm = bmesh.new(); g = []
        for j in range(15):
            t = j / 14; w = .05 + .16 * min(1, t * 4) + .03 * t; d_ = .035 + .05 * min(1, t * 3)
            g.append([bm.verts.new((-d_ - d_ * math.sin(a) * (1 + .25 * math.sin(3 * a + i) * t), w * math.cos(a) + .012 * noise.noise((t * 4, a, i)), -t * ln)) for a in [2 * PI * k / 28 for k in range(28)]])
        for a, b in zip(g, g[1:]):
            for k in range(28): bm.faces.new((a[k], b[k], b[(k + 1) % 28], a[(k + 1) % 28]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, 'coat', M[m], 'B', smooth=True, loc=(6.185, y, 1.72))
    ph('vintage_suitcase', (4.76, -.44, 0), PI / 2, 1., pick=('suitcase_01',), bake='B', tag='SUITCASE', decimate=.8)
    for o in [o for o in bpy.data.objects if o.name.startswith('SUITCASE')]: o.matrix_world = Matrix.Translation((4.76, -.44, 0)) @ Matrix.Rotation(PI / 2, 4, 'Z') @ Matrix.Translation((-.46, -.02, 0))
    box('mat', (.8, .5, .012), (5.4, -4.05, 0), mat('doormat', (.16, .13, .10), .98, tex='knitted_fleece', size=.4, tint=(.35, .28, .2)), 0, bake='A', skip=('-z',)); box('runner', (.8, 2.3, .010), (5.45, -1.75, 0), M['rugedge'], 0, bake='A', skip=('-z',)); box('runner2', (.70, 2.2, .013), (5.45, -1.75, 0), M['runner'], 0, bake='A', skip=('-z',))
    cyl('hall_dl', .11, .05, (5.4, -1.9, 2.45), M['shadeglass'], 32, bake='N'); cyl('land_dl', .13, .05, (5.4, -4.9, 2.45), M['shadeglass'], 32, bake='N')
    box('num', (.13, .012, .08), (6.08, -3.728, 1.52), M['brass'], .003, 1); box('bell', (.05, .02, .08), (6.05, -3.732, 1.12), M['brass'], .004, 2); box('liftbtn', (.07, .012, .14), (6.15, -5.992, 1.05), M['brass'], .003, 1)

def lights():
    W = WARM
    # KEY lights are also real-time spots with shadows; only their bounce is baked. (pos, watts, colour, cone, blend)
    key = [((2.5, 2.3, 2.66), 150, (1, .80, .60), 128, .9, (2.5, 2.35, 0)), ((8.55, 1.6, 2.6), 130, (1, .78, .56), 125, .9, (8.4, 2.2, 0))]
    for p, w, c, a, b, t in key: light('SPOT', p, w, c, .06, spot=(a, b), key=True, look=t)
    light('POINT', (4.02, .46, .98), 26, WARMER, .06); light('POINT', (.46, .42, 1.62), 38, WARMER, .07)
    light('SPOT', (1.1, 1.1, 2.66), 32, W, .05, spot=(110, .9), look=(1.1, 1.1, 0)); light('SPOT', (3.9, 3.9, 2.66), 42, W, .05, spot=(110, .9), look=(3.9, 4.0, 0))
    light('AREA', (7.78, 5.12, 1.44), 7, W, 1.0, sy=.03, look=(7.78, 5.05, 0)); light('AREA', (9.42, 5.12, 1.44), 8, W, 1.1, sy=.03, look=(9.42, 5.05, 0))
    for x in (8.0, 8.9): light('SPOT', (x, 3.32, 1.76), 22, W, .05, spot=(120, .6), look=(x, 3.32, 0))
    light('POINT', (8.55, 1.12, 1.86), 24, W, .10); light('SPOT', (9.2, 4.0, 2.66), 34, W, .05, spot=(130, .9), look=(9.2, 4.0, 0))
    light('POINT', (5.4, -1.9, 2.36), 24, W, .10); light('POINT', (4.77, -2.88, 1.10), 9, WARMER, .05); light('POINT', (5.4, -4.9, 2.34), 26, (1, .84, .66), .10)
    # dusk and city through the glass
    light('AREA', (-.30, 2.8, 1.45), 42, DUSK, 3.8, sy=2.0, look=(2, 2.8, 1.1)); light('AREA', (10.88, 1.4, 1.6), 14, DUSK, 1.9, sy=1.4, look=(9, 1.4, 1.0))

def build():
    materials(); shell(); living(); kitchen(); hall(); lights()
    return bpy.context.scene
