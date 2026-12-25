"""The recurring room. One architecture, many lives: every variant changes only the traces people leave."""
import math, random, sys
from studio import *
W = 2.45; H = 2.75; Y0 = -5.2
WARM = (1.0, .62, .30); DAY = (.80, .90, 1.0); NIGHT = (.32, .48, .85)

def cup(loc, m=None, r=.038, h=.075, rz=0):
    m = m or mat('china', (.78, .76, .72), .18, coat=.4)
    p = [(0, 0), (r * .62, 0), (r * .66, .004), (r * .86, h * .35), (r, h), (r * .93, h), (r * .8, h * .36), (r * .55, .008), (0, .008)]
    c = lathe(p, m, loc); cof = mat('coffee', (.03, .014, .006), .08); cyl((loc[0], loc[1], loc[2] + h * .8), r * .92, .001, cof)
    bpy.ops.mesh.primitive_torus_add(location=(loc[0] + math.cos(rz) * (r + .012), loc[1] + math.sin(rz) * (r + .012), loc[2] + h * .52), rotation=(math.pi/2, 0, rz), major_radius=.02, minor_radius=.004, major_segments=32)
    bpy.context.object.data.materials.append(m); bpy.ops.object.shade_smooth()
    lathe([(0, 0), (.045, 0), (.068, .009), (.066, .011), (.044, .003), (0, .003)], m, (loc[0], loc[1], loc[2] - .001)); return c

def coat(loc, color=(.05, .05, .055), rz=0, seed=1, w=.42, h=1.05):
    """A coat on a hook: a draped, folded surface."""
    rnd = random.Random(seed); m = mat('wool', color, .95, sheen=.5); vs, fs = [], []; nu, nv = 80, 60; a0 = [rnd.uniform(0, 6.28) for _ in range(5)]
    for j in range(nv + 1):
        v = j / nv; wid = (.05 + (w - .05) * min(1, (v / .16)) ** .55) * (1 + .1 * v); dep = .035 + .10 * min(1, v / .2) ** .7
        for i in range(nu):
            a = 2 * math.pi * i / nu; f = 1 + (.10 * math.sin(a * 5 + a0[0] + v * 2) + .06 * math.sin(a * 9 + a0[1] - v * 3)) * min(1, v * 2.2)
            vs.append((math.cos(a) * wid / 2 * f, math.sin(a) * dep * f - dep * .6, -v * h - .02 * math.sin(a * 2 + a0[2]) * v))
    for j in range(nv):
        for i in range(nu): b = (i + 1) % nu; fs.append((j * nu + i, j * nu + b, (j + 1) * nu + b, (j + 1) * nu + i))
    me = bpy.data.meshes.new('coat'); me.from_pydata(vs, [], fs); me.update()
    for f in me.polygons: f.use_smooth = True
    me.materials.append(m); o = link(bpy.data.objects.new('coat', me)); o.location = loc; o.rotation_euler = (0, 0, rz); return o

def paper(loc, rz=0, s=(.21, .297), color=(.72, .70, .64), tex=None):
    o = box(loc, (s[0], s[1], .0006), mat('paper', color, .9), rot=(0, 0, math.radians(rz)))
    if tex:
        me = bpy.data.meshes.new('sheet'); x, y = s[0] / 2, s[1] / 2; me.from_pydata([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', c) for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
        m = mat('ink', (1, 1, 1), .9); N, L = m.node_tree.nodes, m.node_tree.links; t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'/opt/assets/tex/{tex}.png')
        h = N.new('ShaderNodeHueSaturation'); h.inputs['Value'].default_value = .92; L.new(t.outputs[0], h.inputs['Color']); L.new(h.outputs[0], next(n for n in N if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
        me.materials.append(m); q = link(bpy.data.objects.new('sheet', me)); q.location = (loc[0], loc[1], loc[2] + .0005); q.rotation_euler = (0, 0, math.radians(rz))
    return o

def wineglass(loc, fill=0, h=.2, r=.036, wine=(.12, .004, .008)):
    g = mat('glass', (1, 1, 1), .0, trans=1, ior=1.45); b = h * .48
    p = [(0, 0), (r * .95, 0), (r * .95, .0015), (.006, .006), (.0036, .02), (.0036, b), (.012, b + .008), (r * .85, b + h * .2), (r, b + h * .33), (r * .82, h), (r * .80, h), (r * .97, b + h * .33), (r * .82, b + h * .205), (.010, b + .011), (0, b + .010)]
    o = lathe(p, g, loc)
    if fill: lathe([(0, b + .0112), (.0098, b + .0118), (r * .81, b + h * .206), (r * .81 + (r * .15) * fill, b + h * .206 + h * .1 * fill), (0, b + h * .206 + h * .1 * fill)], mat('wine', wine, 0, trans=1, ior=1.34), loc)
    return o

def shell(door_angle=62, next_furn=True):
    plaster = texmat('beige_wall_001', .45, tint=(.60, .63, .62), sat=.25, val=.92, rough_mul=1.1, bump=.5)
    plaster2 = texmat('beige_wall_001', .45, tint=(.72, .70, .64), sat=.3, val=.95, bump=.5)
    floor = texmat('old_wood_floor', .42, tint=(.62, .54, .47), sat=.75, val=.8, rough_mul=.85, rot=math.pi/2); wh = WHITE(); ceil = mat('ceil', (.55, .54, .51), .9)
    bb(-W - .2, W + .2, Y0 - .2, 6.2, -.1, 0, floor); bb(-W - .2, W + .2, Y0 - .2, .16, H, H + .1, ceil); bb(-W - .2, W + .2, .16, 6.2, H, H + .1, ceil)
    wall_x(0, -W - .2, W + .2, H, [(-1.62, -.70, 0, 2.18)], plaster, base=wh, trim=wh)
    wall_y(-W, Y0, 0, H, [(-2.75, -1.45, .72, 2.42)], plaster, t=.28, base=wh, trim=wh, sgn=-1); wall_y(W, Y0, 0, H, [], plaster, base=wh)
    bb(-W - .2, W + .2, Y0 - .3, Y0 - .15, 0, H, plaster)
    sash_y(-W - .14, -2.75, -1.45, .72, 2.42, 2, 4, wh)
    for z in (H - .09,): bb(-W, W, -.09, 0, z, H, wh, .03); bb(-W, -W + .09, Y0, 0, z, H, wh, .03); bb(W - .09, W, Y0, 0, z, H, wh, .03)
    d = panel_door(.9, 2.15, m=wh); d.location = (-1.61, .13, .008); d.rotation_euler = (0, 0, math.radians(door_angle))
    # next room
    wall_y(-W, .16, 6, H, [(1.2, 2.4, .72, 2.42)], plaster2, t=.28, base=wh, trim=wh, sgn=-1); sash_y(-W - .14, 1.2, 2.4, .72, 2.42, 2, 4, wh)
    wall_x(4.2, -W - .2, W + .2, H, [], plaster2, base=wh); wall_y(W, .16, 6, H, [], plaster2, base=wh)
    if next_furn: ph('painted_wooden_chair_01', (-1.0, 3.55, 0), rz=185); ph('hanging_picture_frame_03', (-1.05, 4.17, 1.35))
    # window light blockers outside
    for y in (-2.1, 1.8): pass

def lights(day=1, lamp=1, nxt=1, night=1, table=(.72, -1.55), lampz=1.62):
    if day:
        area((-W - 1.6, -2.1, 2.5), (-.3, -2.0, .5), 2.2, 210, DAY, 'day', size_y=1.9); area((-W - 1.6, 1.8, 2.5), (-.3, 1.9, .5), 2.2, 150, DAY, 'day', size_y=1.9)
        o = bb(-9, -8.9, -9, 9, -4, 8, mat('sky', (0, 0, 0), 1, emit=(.70, .82, .95), estr=1.3)); o.lightgroup = group('day')
    if night:
        area((-W - 2.2, -2.9, 3.1), (-.2, -1.5, .2), .5, 60, NIGHT, 'night'); area((-W - 2.2, 1.4, 3.1), (-.2, 2.4, .2), .5, 50, NIGHT, 'night')
    if lamp:
        x, y = table; ph('modern_ceiling_lamp_01', (x, y, lampz)); point((x, y, lampz + .085), 26, WARM, .035, 'lamp')
        for i in (0,): cyl((x, y, (H + lampz + .9) / 2), .003, H - lampz - .9, mat('cord', (.02, .02, .02), .6))
    if nxt: area((.9, 2.0, 2.5), (-1.2, 1.6, .6), .5, 55, (1, .66, .36), 'next')

CAM = dict(loc=(.0, -5.05, 1.32), target=(.0, 0, 1.18), lens=30)

def room(v=0, **k):
    """Life variants. v selects the traces left on the table, walls and hooks."""
    reset(); shell(k.get('door', 62)); tx, ty = .72, -1.55
    lights(table=(tx, ty), day=k.get('day', 1), lamp=k.get('lamp', 1), nxt=k.get('next', 1), night=k.get('night', 1))
    ph('wooden_table_02', (tx, ty, 0), rz=0, scale=1.05, dark=(.55, .8)); T = .8 * 1.05
    ch = 'painted_wooden_chair_01'; hooks = mat('iron', (.03, .03, .03), .5, 1)
    for i in range(3): cyl((-.36 + .22 * i, -.03, 1.72), .008, .07, hooks, rot=(math.pi/2, 0, 0))
    bb(-.45, .17, -.022, 0, 1.68, 1.76, WHITE(), .004)
    if v == 0:      # this one: two chairs, two cups, a coat, a picture
        ph(ch, (tx - .80, ty + .02, 0), rz=93); ph(ch, (tx + .82, ty - .06, 0), rz=-101); cup((tx - .3, ty - .06, T), rz=2.6); cup((tx + .33, ty + .05, T), rz=.4)
        coat((-.36, -.09, 1.72)); coat((.08, -.09, 1.72), (.16, .12, .08), seed=5, h=.92, w=.36); ph('hanging_picture_frame_02', (1.72, -.035, 1.36)); ph('ceramic_vase_01', (tx + .02, ty + .2, T), scale=.6)
    elif v == 1:    # left-handed: mirrored traces
        ph(ch, (tx - .80, ty + .02, 0), rz=93); ph(ch, (tx + .82, ty - .06, 0), rz=-101); cup((tx - .3, ty + .10, T), rz=-1.0); cup((tx + .33, ty + .05, T), rz=.4)
        coat((-.14, -.09, 1.72)); coat((.08, -.09, 1.72), (.16, .12, .08), seed=5, h=.92, w=.36); ph('hanging_picture_frame_02', (1.72, -.035, 1.36)); ph('ceramic_vase_01', (tx + .02, ty + .2, T), scale=.6)
        paper((tx - .36, ty - .14, T + .001), 24)
    elif v == 2:    # never learned to swim: a trunk packed for elsewhere, mountains rather than sea
        ph(ch, (tx - .80, ty + .02, 0), rz=93); ph(ch, (tx + .3, ty + .75, 0), rz=8); cup((tx - .3, ty - .06, T), rz=2.6)
        coat((-.36, -.09, 1.72), (.10, .035, .03), seed=9); ph('hanging_picture_frame_01', (1.72, -.035, 1.12)); ph('vintage_suitcase', (1.75, -.32, 0), rz=8); ph('decorative', (0,0,0)) if False else None
    elif v == 3:    # with a sister: a third place at the table
        ph(ch, (tx - .80, ty + .02, 0), rz=93); ph(ch, (tx + .82, ty - .06, 0), rz=-101); ph(ch, (tx + .02, ty + .72, 0), rz=4)
        for a, b, c in ((-.3, -.06, 2.6), (.33, .05, .4), (.05, .2, 1.5)): cup((tx + a, ty + b, T), rz=c)
        for i, c in enumerate(((.05, .05, .055), (.10, .10, .13), (.16, .12, .08))): coat((-.36 + .22 * i, -.09, 1.72), c, seed=3 + i, h=1.0 - .1 * i, w=.34)
        ph('hanging_picture_frame_02', (1.35, -.035, 1.36)); ph('hanging_picture_frame_03', (2.05, -.035, 1.36))
    elif v == 4:    # sleeps well: flowers, order, an open door
        ph(ch, (tx - .74, ty + .0, 0), rz=90); ph(ch, (tx + .74, ty + .0, 0), rz=-90); coat((-.36, -.09, 1.72)); ph('potted_plant_01', (2.0, -.45, 0), scale=.85)
        ph('ceramic_vase_02', (tx, ty, T), scale=.7); ph('hanging_picture_frame_02', (1.72, -.035, 1.36))
    elif v == 5:    # the one whose phone rang: one chair drawn out, one cup, a phone face down
        ph(ch, (tx - .92, ty - .05, 0), rz=78); ph(ch, (tx + .74, ty + .0, 0), rz=-90); cup((tx - .3, ty - .06, T), rz=2.6)
        coat((-.36, -.09, 1.72)); coat((.08, -.09, 1.72), (.16, .12, .08), seed=5, h=.92, w=.36); ph('hanging_picture_frame_02', (1.72, -.035, 1.36))
        box((tx + .02, ty - .08, T + .005), (.075, .155, .009), mat('phone', (.01, .01, .012), .12, coat=1), .004, rot=(0, 0, .3))
        s = mat('screen', (0, 0, 0), .3, emit=(.6, .8, 1), estr=30); o = box((tx + .02, ty - .08, T + .0007), (.071, .15, .0008), s, rot=(0, 0, .3)); o.lightgroup = group('phone')
    elif v == 6:    # empty: before anyone, or after everyone
        pass
    camera(**k.get('cam', CAM)); return tx, ty, T

TABLE = dict(loc=(.02, -3.02, 1.17), target=(.74, -1.5, .86), lens=42, fstop=4, focus=1.75)
WINDOW = dict(loc=(1.75, -4.1, 1.38), target=(-2.4, -1.75, 1.18), lens=30)
PHONE = dict(loc=(.30, -2.72, 1.08), target=(.72, -1.58, .85), lens=50, fstop=4, focus=1.18)
