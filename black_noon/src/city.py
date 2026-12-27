"""Procedural Tokyo: buildings, avenue, signs, lattice tower, expressway, sky."""
import bpy, math, numpy as np, os
from core import *
from PIL import Image, ImageDraw, ImageFont

# ------------------------------------------------------------------ materials
def power_mask(g, q):
    d = g.vec('DISTANCE', g.geo(), q['power_c'])
    return ((d > q['power_r']) * q['power'])
def m_facade(kind):
    """kind: 0 glass tower, 1 concrete office, 2 residential, 3 dark crown tower"""
    P = [dict(cw=1.6, fh=3.9, fx=.93, fy=.80, wall=((.05, .06, .075), (.12, .13, .15)), rough=.16, lit=.24, cool=.50),
         dict(cw=2.9, fh=3.7, fx=.80, fy=.52, wall=((.22, .21, .20), (.42, .40, .37)), rough=.7, lit=.27, cool=.35),
         dict(cw=3.6, fh=3.0, fx=.62, fy=.60, wall=((.30, .24, .20), (.46, .43, .40)), rough=.75, lit=.24, cool=.10),
         dict(cw=2.1, fh=4.0, fx=.55, fy=.86, wall=((.03, .032, .04), (.09, .085, .085)), rough=.28, lit=.20, cool=.30)][kind]
    def f(g):
        q = glob(g); u, v, _ = g.sep(g.uv()); r = g.obj()
        cx, cy = u / P['cw'], v / P['fh']; ix, iy = cx.floor(), cy.floor(); fx, fy = cx.fract(), cy.fract()
        n = g.white(g.xyz(ix, iy, r * 97.0)); n2 = g.white(g.xyz(ix + 13.0, iy, r * 53.0)); nf = g.white(g.xyz(iy, r * 31.0, 5.0)); nb = g.white(g.xyz((ix / 4.0).floor(), iy, r * 71.0))
        win = ((fx - .5).abs() < P['fx'] / 2) * ((fy - .52).abs() < P['fy'] / 2) * (v > .5)
        lit = ((n * .45 + nb * .35 + nf * .2) < (P['lit'] + .12 * r)) * 1.0
        shade = (.35 + .65 * n2) * (.55 + .6 * fy) * (1.0 - .55 * ((fx * 3.0 + n * 7.0).fract() < .12))
        warm = g.ramp(g.white(g.xyz(nb, r, 3.0)), [(0, (1.0, .50, .20)), (.45, (1.0, .70, .40)), (.75, (.85, .92, 1.0)), (1, (.55, .80, 1.0))])
        cool = g.ramp(n2, [(0, (.75, .88, 1.0)), (1, (1.0, .80, .55))])
        col = g.mix((r + P['cool'] - .5).sat(), warm, cool)
        d = g.cam(); far = d.smooth(700.0, 2200.0)
        avg = P['lit'] * P['fx'] * P['fy'] * .55
        e = (win * lit * shade) * (1.0 - far) + far * avg * (.4 + 1.2 * nb)
        wall = g.mix(r, P['wall'][0], P['wall'][1])
        dirt = g.noise(g.geo(), .15, 3.0)
        wall = g.scale(wall, .6 + .7 * dirt)
        w = win * (1.0 - far)
        base = g.mix(w, wall, (.012, .016, .022))
        burn = q['dead']
        return g.bsdf(base, rough=P['rough'] * (1.0 - w) + .07 * w + far * .2, spec=.5 + .4 * w, emit=col, estr=e * 1.15 * power_mask(g, q) * (1.0 - burn))
    def ch(g):
        a = sum(P['wall'][1]) / 3 * .7; e = .30 * P['lit'] * P['fx'] * P['fy'] * power_mask(g, glob(g))
        n = g.n('ShaderNodeBsdfDiffuse'); g.put(n.inputs[0], (a, a, a)); return g.adds(S(g, n.outputs[0]), g.emit((1, .8, .6), e))
    return material(f'facade{kind}', f, cheap=ch)
def m_plain(name, col, rough=.6, metal=0.0, emit=None, estr=0.0, noise=0.0, coat=0.0, powered=False, fog=True):
    def f(g):
        c = col
        if noise:
            n = g.noise(g.coord(), noise, 4.0, .6); c = g.scale(g.rgb(col), .55 + .9 * n)
        es = estr
        if powered and emit: es = estr * power_mask(g, glob(g))
        return g.bsdf(c, rough, metal, emit=emit, estr=es, coat=coat)
    return material(name, f, fog)
def tex(name, kind): return f'{ASSETS}/{name}/{name}_1K-JPG_{kind}.jpg'
def m_road():
    def f(g):
        q = glob(g); p = g.geo(); x, y, _ = g.sep(p); uv = g.vec('SCALE', p, .16)
        c = g.img(tex('Asphalt026C', 'Color'), uv); ro = g.sep(g.img(tex('Asphalt026C', 'Roughness'), uv, noncolor=True))[0]; h = g.sep(g.img(tex('Asphalt026C', 'Displacement'), uv, noncolor=True))[0]
        wet = g.noise(p, .11, 3.0, .55).smooth(.40, .58)
        ax, ay = x.abs(), y.abs()
        far = 1.0 - g.cam().smooth(250.0, 700.0)
        # lane paint for the N-S avenue and the E-W street, zebra crossings, diagonals of the scramble
        dash = ((y / 10.0).fract() < .5) * (ay > 24.0)
        ln = ((ax - 4.2).abs() < .09) * dash + ((ax - 8.4).abs() < .09) * dash + ((ax - .22).abs() < .08) * (ay > 24.0) + ((ax - 12.7).abs() < .1) * (ay > 24.0)
        dash2 = ((x / 10.0).fract() < .5) * (ax > 24.0)
        ln = ln + ((ay - 4.0).abs() < .09) * dash2 + (ay < .1) * (ax > 24.0)
        z1 = ((x / 1.0).fract() < .5) * ((ay - 19.5).abs() < 2.6) * (ax < 13.0)
        z2 = ((y / 1.0).fract() < .5) * ((ax - 19.0).abs() < 2.6) * (ay < 13.0)
        dg = (((x - y) * .7071).abs() < 2.6) * ((((x + y) * .7071) / 1.0).fract() < .5) * (ax < 15.5) * (ay < 15.5)
        paint = (ln + z1 + z2 + dg).sat() * g.noise(p, 1.7, 4.0, .7).smooth(.32, .5) * far
        road = ((ax < 13.2) + (ay < 9.5)).sat()
        side = g.mix(((x / .6).fract() < .05) + ((y / .6).fract() < .05), (.16, .155, .15), (.06, .06, .06))
        base = g.mix(road, g.scale(side, .6 + .6 * g.noise(p, .6, 3.0)), g.scale(c, .42))
        base = g.mix(paint * .85, base, (.62, .61, .57))
        base = g.scale(base, 1.0 - .55 * wet)
        rough = (ro * .6 + .28) * (1.0 - wet) + .055 * wet
        # city lights far beyond the modelled blocks
        dist = g.cam(); cell = g.voro(p, .030, out='Distance'); tw = g.noise(p, .021, 0.0); den = g.noise(p, .0011, 4.0, .6).smooth(.40, .62); rad = g.math('SQRT', x * x + y * y); blk = ((x / 74.0).fract() < .10) + ((y / 74.0).fract() < .10)
        pts = ((cell < .20) * (tw > .47) * 1.0 + blk.sat() * .10) * 1.0; fr = dist.smooth(1800.0, 5200.0); pts = pts * (1.0 - fr) + fr * .055; pts = pts * den * rad.smooth(q['far_r'], q['far_r'] + 260.0); on = 1.0 - ((g.vec('DISTANCE', p, q['power_c']) < q['power_r']) * (1.0 - q['power']))
        return g.bsdf(base, rough, spec=.5, normal=g.bump(h * (1.0 - wet * .92), .35, .02), emit=g.mix(tw, (1.0, .52, .20), (.85, .90, 1.0)), estr=pts * on * 5.0 * g.path())
    def ch(g):
        n = g.n('ShaderNodeBsdfDiffuse'); g.put(n.inputs[0], (.05, .05, .05)); return S(g, n.outputs[0])
    return material('road', f, cheap=ch)
WORDS = ['薬局', '酒場', 'カラオケ', '喫茶店', '電気館', '本と古書', 'ラーメン', '焼鳥', '質屋', '歯科', '映画館', '銭湯', '居酒屋', '写真', '寿司', '時計', '花屋', '占い', '麻雀', '駐車場', '二十四時', '夜光楼', '眼鏡', '珈琲']
def sign_atlas():
    p = f'{WORK}/signs.png'
    if os.path.exists(p): return p
    rng = np.random.default_rng(4); W = 2048; im = Image.new('RGB', (W, 2048), (0, 0, 0)); d = ImageDraw.Draw(im)
    pal = [((190, 20, 30), (255, 245, 230)), ((10, 60, 150), (240, 250, 255)), ((235, 235, 225), (200, 20, 30)), ((12, 12, 16), (255, 70, 120)), ((12, 14, 18), (60, 230, 235)), ((250, 180, 20), (30, 20, 10)), ((10, 90, 60), (250, 255, 235)), ((14, 10, 20), (255, 170, 40)), ((235, 240, 245), (15, 60, 140))]
    for i in range(32):   # 16 x 2 vertical signs of 128 x 1024
        x0, y0 = (i % 16) * 128, (i // 16) * 1024; bg, fg = pal[rng.integers(len(pal))]; w = WORDS[i % len(WORDS)]
        d.rectangle([x0 + 3, y0 + 3, x0 + 124, y0 + 1020], fill=bg, outline=fg, width=5)
        sz = min(100, int(960 / len(w))); ft = ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf', sz); st = min(sz * 1.12, 940 / len(w)); oy = y0 + 512 - st * len(w) / 2
        for k, ch in enumerate(w): d.text((x0 + 64, oy + st * (k + .5)), ch, font=ft, fill=fg, anchor='mm', stroke_width=2, stroke_fill=fg)
    im.save(p); return p
def m_shopfront(i, col):
    def f(g):
        q = glob(g); u, v, _ = g.sep(g.uv()); r = g.obj(); cx = u / 1.9; fx = cx.fract(); n = g.white(g.xyz(cx.floor(), r * 41.0, 2.0)); n2 = g.white(g.xyz((u * 3.1).floor(), (v * 2.3).floor(), r * 17.0))
        glass = ((fx - .5).abs() < .465) * (v > .35) * (v < 3.5); head = (v > 3.5) * (v < 4.4)
        inside = (.12 + .55 * v / 3.5) * (.35 + .9 * n2) * (n > .22)
        c = g.mix(n2, col, (1.0, .86, .70)); hc = g.ramp(g.white(g.xyz((u / 5.7).floor(), r * 13.0, 9.0)), [(0, (.9, .08, .06)), (.3, (.05, .45, .9)), (.55, (.1, .75, .4)), (.8, (1, .6, .1)), (1, (.9, .9, .95))], 'CONSTANT')
        return g.bsdf((.03, .03, .035), .12, emit=g.mix(head, c, hc), estr=(glass * inside * 1.5 + head * .9) * power_mask(g, q))
    return material(f'shopfront{i}', f)
def m_sign():
    p = sign_atlas()
    def f(g):
        c = g.img(p, g.uv()); q = glob(g)
        return g.bsdf((.02, .02, .02), .3, emit=c, estr=3.2 * power_mask(g, q))
    return material('sign', f)
def m_screen():
    """Big video wall: flowing abstract pattern."""
    def f(g):
        q = glob(g); u, v, _ = g.sep(g.uv()); t = q['time']
        w = g.noise(g.xyz(u * 1.2 + t * .15, v * 1.4, t * .2), 1.6, 2.0, .5, 1.5)
        c = g.ramp(w, [(.25, (.02, .10, .5)), (.45, (.05, .55, .75)), (.55, (1.0, .35, .12)), (.7, (.9, .06, .30)), (.85, (1, .9, .7))])
        px = (.55 + .45 * ((u * 90.0).fract() < .8)) * (.55 + .45 * ((v * 60.0).fract() < .8))
        return g.bsdf((.01, .01, .01), .25, emit=c, estr=px * 2.4 * power_mask(g, q))
    return material('screen', f)

# ------------------------------------------------------------------ building generators (local origin at base centre)
def frame_uv(mb, w, d, z0, z1, mat): mb.box((0, 0, (z0 + z1) / 2), (w, d, z1 - z0), mat)
def ledges(mb, w, d, z0, z1, fh, out, th, mat):
    z = np.arange(z0 + fh, z1 - .1, fh)
    for a in z: mb.box((0, 0, a), (w + 2 * out, d + 2 * out, th), mat)
def piers(mb, w, d, z0, z1, step, s, mat):
    for x in np.linspace(-w / 2, w / 2, max(2, int(round(w / step)) + 1)):
        for y in (-d / 2, d / 2): mb.box((x, y, (z0 + z1) / 2), (s, s, z1 - z0), mat)
    for y in np.linspace(-d / 2, d / 2, max(2, int(round(d / step)) + 1))[1:-1]:
        for x in (-w / 2, w / 2): mb.box((x, y, (z0 + z1) / 2), (s, s, z1 - z0), mat)
def roof(mb, rng, w, d, z, mat, mast=None, red=None):
    mb.box((0, 0, z + .5), (w + .5, d + .5, 1.0), mat)
    for _ in range(rng.integers(4, 9)):
        a, b, h = rng.uniform(1.5, w * .3), rng.uniform(1.5, d * .3), rng.uniform(1.2, 4)
        mb.box((rng.uniform(-.33, .33) * w, rng.uniform(-.33, .33) * d, z + 1 + h / 2), (a, b, h), mat)
    if rng.random() < .6:
        h = rng.uniform(6, 18); x, y = rng.uniform(-.2, .2) * w, rng.uniform(-.2, .2) * d
        mb.cyl((x, y, z), (x, y, z + h), .16, .05, 6, mast if mast is not None else mat)
        if red is not None: mb.box((x, y, z + h), (.7, .7, .7), red)
    if red is not None:
        for sx in (-1, 1): mb.box((sx * w * .48, w and d * .48, z + 1.6), (.8, .8, .8), red)
def make_building(i, rng):
    mb = MB(); kind = i % 4
    if kind == 0:      # glass tower with setbacks
        w, d, H = rng.uniform(28, 44), rng.uniform(28, 44), rng.uniform(120, 230); z = 0; n = rng.integers(1, 4)
        for k in range(n):
            z1 = H * (k + 1) / n if k < n - 1 else H; s = 1 - .16 * k
            frame_uv(mb, w * s, d * s, z, z1, 0); piers(mb, w * s, d * s, z, z1, 6.4, .28, 1); ledges(mb, w * s, d * s, z, z1, 15.6, .12, .5, 1); z = z1
        roof(mb, rng, w * s, d * s, H, 1, 1, 2)
        mats = [m_facade(0), m_plain('mull', (.11, .12, .14), .35, .7), m_plain('aviation', (.3, 0, 0), .5, emit=(1, .04, .02), estr=14.0, powered=True)]
    elif kind == 1:    # banded office
        w, d, H = rng.uniform(22, 38), rng.uniform(20, 34), rng.uniform(40, 110)
        frame_uv(mb, w, d, 0, H, 0); ledges(mb, w, d, 0, H, 3.7, .35, .55, 1); piers(mb, w, d, 0, H, 8.7, .8, 1); roof(mb, rng, w, d, H, 1, 1, 2)
        c = [(.33, .31, .29), (.22, .23, .25), (.40, .36, .30)][rng.integers(3)]
        mats = [m_facade(1), m_plain(f'conc{c[0]}', c, .75, noise=.6), m_plain('aviation', (.3, 0, 0), .5, emit=(1, .04, .02), estr=14.0, powered=True)]
    elif kind == 2:    # apartment slab with balconies
        w, d, H = rng.uniform(26, 48), rng.uniform(13, 17), rng.uniform(28, 75)
        frame_uv(mb, w, d, 0, H, 0)
        for a in np.arange(3.0, H - 1, 3.0):
            mb.box((0, -d / 2 - .7, a), (w, 1.4, .16), 1); mb.box((0, -d / 2 - 1.36, a + .55), (w, .07, 1.0), 1)
        for x in np.linspace(-w / 2, w / 2, int(w / 7.2) + 1): mb.box((x, -d / 2 - .7, H / 2), (.18, 1.4, H), 1)
        roof(mb, rng, w, d, H, 1); mats = [m_facade(2), m_plain('balc', (.36, .33, .30), .8, noise=.5)]
    else:              # dark crown tower
        w = rng.uniform(26, 36); d = w * rng.uniform(.85, 1.1); H = rng.uniform(100, 190)
        frame_uv(mb, w, d, 0, H * .86, 0); piers(mb, w, d, 0, H * .9, 4.2, .7, 1); frame_uv(mb, w * .78, d * .78, H * .86, H, 0); piers(mb, w * .78, d * .78, H * .86, H * 1.04, 4.2, .6, 1)
        roof(mb, rng, w * .76, d * .76, H, 1, 1, 2); mb.box((0, 0, H * .905), (w * .99, d * .99, .5), 3)
        mats = [m_facade(3), m_plain('darkmet', (.045, .045, .052), .38, .5), m_plain('aviation', (.3, 0, 0), .5, emit=(1, .04, .02), estr=14.0, powered=True), m_plain('crown', (.1, .1, .1), .5, emit=(1, .72, .42), estr=5.0, powered=True)]
    me = mb.mesh(f'bld{i}', mats); me['dims'] = (float(w), float(d), float(H)); return me
def make_shop(i, rng):
    """Street-front building with stacked signs."""
    mb = MB(); w, d, H = rng.uniform(11, 20), 18.0, rng.uniform(24, 58)
    frame_uv(mb, w, d, 4.6, H, 0); mb.box((0, 0, 2.3), (w - .5, d - .5, 4.6), 3)
    ledges(mb, w, d, 4.6, H, 3.7, .25, .4, 1); piers(mb, w, d, 0, H, w, .7, 1); roof(mb, rng, w, d, H, 1)
    mb.box((0, -d / 2 - .55, 4.7), (w, 1.1, .35), 1)
    def sign(cx, y, z, sw, sh, axis):
        k = rng.integers(32); u0, v0 = (k % 16) / 16, 1 - (k // 16 + 1) / 2; uv = [[u0, v0], [u0 + 1 / 16, v0], [u0 + 1 / 16, v0 + .5], [u0, v0 + .5]]
        if axis == 'x':   # projecting sign, readable along the street
            for sx in (-1, 1):
                v = [[cx + sx * .16, y - sw / 2 * -sx, z - sh / 2], [cx + sx * .16, y + sw / 2 * -sx, z - sh / 2], [cx + sx * .16, y + sw / 2 * -sx, z + sh / 2], [cx + sx * .16, y - sw / 2 * -sx, z + sh / 2]]
                mb.add(v[::-1] if False else v, [[0, 1, 2, 3]], 2, [[uv[1], uv[0], uv[3], uv[2]]] if sx > 0 else [[uv[1], uv[0], uv[3], uv[2]]])
            mb.box((cx, y, z), (.3, sw + .06, sh + .06), 1)
        else:
            mb.add([[cx - sw / 2, y, z - sh / 2], [cx + sw / 2, y, z - sh / 2], [cx + sw / 2, y, z + sh / 2], [cx - sw / 2, y, z + sh / 2]], [[0, 1, 2, 3]], 2, [uv]); mb.box((cx, y + .12, z), (sw + .1, .2, sh + .1), 1)
    for sx in (-1, 1):
        z = 7.5
        while z < H - 6 and rng.random() < .85:
            sh = rng.uniform(5, 10); sign(sx * (w / 2 - .5), -d / 2 - 1.2, z + sh / 2, 1.5, sh, 'x'); z += sh + .6
    if rng.random() < .55: sh = rng.uniform(7, 12); sign(rng.uniform(-.2, .2) * w, -d / 2 - .42, H * .62, sh / 8 * 1.6, sh, 'y')
    if i % 5 == 0:
        a, b = w * .82, H * .32; z = H * .66
        mb.add([[-a / 2, -d / 2 - .6, z - b / 2], [a / 2, -d / 2 - .6, z - b / 2], [a / 2, -d / 2 - .6, z + b / 2], [-a / 2, -d / 2 - .6, z + b / 2]], [[0, 1, 2, 3]], 4, [[[0, 0], [1, 0], [1, 1], [0, 1]]]); mb.box((0, -d / 2 - .4, z), (a + .5, .3, b + .5), 1)
    shopc = [((1, .78, .5), 5.0), ((.75, .9, 1), 5.5), ((1, .55, .3), 4.0)][i % 3]
    mats = [m_facade([1, 2, 0][i % 3]), m_plain('shopconc', (.2, .2, .21), .7, noise=.7), m_sign(), m_shopfront(i % 3, shopc[0]), m_screen()]
    me = mb.mesh(f'shop{i}', mats); me['dims'] = (float(w), float(d), float(H)); return me

class City:
    """Avenue runs N-S (y axis) through a scramble crossing at the origin."""
    def __init__(s, seed=1, radius=2300, detail=True, clear=None, tower=True, street=True, highway=True):
        set_glob(far_r=radius * .93); rng = np.random.default_rng(seed); s.b = []; s.coll = bpy.data.collections.new('CITY'); bpy.context.scene.collection.children.link(s.coll)
        s.protos = [make_building(i, rng) for i in range(16)]; s.shops = [make_shop(i, rng) for i in range(12)]
        s.ground = obj('ground', new_mesh('ground', [[-9000, -9000, 0], [9000, -9000, 0], [9000, 9000, 0], [-9000, 9000, 0]], [[0, 1, 2, 3]], [m_road()]), coll=s.coll)
        def put(me, x, y, rz, sc=(1, 1, 1)):
            if clear and any((x - cx) ** 2 + (y - cy) ** 2 < cr * cr for cx, cy, cr in clear): return
            o = obj('B', me, (x, y, 0), (0, 0, rz), sc, s.coll); w, d, H = me['dims']; s.b.append((o, x, y, max(w, d), H * sc[2]))
        # frontage along avenue and cross street
        if street:
            for side in (-1, 1):
                for sgn in (-1, 1):
                    y = 16.0
                    while y < 620:
                        me = s.shops[rng.integers(12)]; w = me['dims'][0]; put(me, side * (18.6 + 9), sgn * (y + w / 2), -math.pi / 2 * side, (1, 1, rng.uniform(.8, 1.35))); y += w + .5
                        if rng.random() < .1: y += 9
                    x = 38.0
                    while x < 420:
                        me = s.shops[rng.integers(12)]; w = me['dims'][0]; put(me, side * (x + w / 2), sgn * (14.6 + 9), 0 if sgn > 0 else math.pi, (1, 1, rng.uniform(.8, 1.3))); x += w + .5
        # blocks
        step = 58; n = int(radius / step) + 1
        for ix in range(-n, n + 1):
            for iy in range(-n, n + 1):
                x = ix * step + rng.uniform(-7, 7); y = iy * step + rng.uniform(-7, 7); r = math.hypot(x, y)
                if r > radius or abs(x) < 62 or abs(y) < 58 or (rng.random() < .07): continue
                if highway and abs(x + 190 - .10 * y) < 34: continue
                if tower and math.hypot(x - TOWER[0], y - TOWER[1]) < 95: continue
                hub = math.exp(-(r / 420) ** 2) + .8 * math.exp(-(math.hypot(x - 750, y - 900) / 350) ** 2) + .8 * math.exp(-(math.hypot(x + 900, y - 500) / 330) ** 2) + .6 * math.exp(-(math.hypot(x + 400, y + 1200) / 400) ** 2)
                tall = rng.random() < .10 + .62 * hub
                k = rng.choice([0, 3]) + 4 * rng.integers(4) if tall else rng.choice([1, 2]) + 4 * rng.integers(4)
                put(s.protos[k], x, y, rng.choice([0, math.pi / 2, math.pi]) + rng.normal(0, .02), (1, 1, rng.uniform(.72, 1.2) * (.8 + .35 * hub if tall else .8)))
        if tower: s.tower = obj('TOWER', make_tower(), (*TOWER, 0), coll=s.coll)
        if highway: s.highway = obj('HWY', make_highway(), coll=s.coll)
        if street: s.street_furniture(rng)
    def street_furniture(s, rng):
        mb = MB(); mb.cyl((0, 0, 0), (0, 0, 8.2), .11, .07, 8, 0); mb.box((1.1, 0, 8.2), (2.2, .1, .1), 0); mb.box((1.9, 0, 8.12), (.9, .28, .1), 1)
        lamp = mb.mesh('lamp', [m_plain('pole', (.06, .06, .065), .4, .6), m_plain('lampglow', (.1, .1, .1), .5, emit=(1, .82, .6), estr=26.0, powered=True)])
        for side in (-1, 1):
            for y in np.arange(-460, 461, 28):
                if abs(y) > 20: obj('L', lamp, (side * 14.2, y, 0), (0, 0, 0 if side < 0 else math.pi), coll=s.coll)
        mb = MB(); mb.cyl((0, 0, 0), (0, 0, 6), .12, .1, 8, 0); mb.box((-2.4, 0, 5.9), (4.8, .12, .12), 0); mb.box((-4, -.12, 5.9), (1.5, .25, .5), 0)
        for k, c in enumerate((1, 2, 3)): mb.cyl((-4.45 + .45 * k, -.24, 5.9), (-4.45 + .45 * k, -.30, 5.9), .17, .17, 14, c)
        sig = mb.mesh('signal', [m_plain('pole', (.06, .06, .065), .4, .6), m_plain('sg', (0, .05, .03), .5), m_plain('sy', (.05, .04, 0), .5), m_plain('sr', (.1, 0, 0), .5, emit=(1, .05, .03), estr=16.0, powered=True)])
        for x, y, r in ((14.5, -15, 0), (-14.5, 15, math.pi), (15, 14.5, math.pi / 2), (-15, -14.5, -math.pi / 2)): obj('SG', sig, (x, y, 0), (0, 0, r), coll=s.coll)

TOWER = (330.0, 620.0)
def make_tower():
    """Red/white lattice broadcast tower, 333 m."""
    mb = MB(); H = 333.0
    def half(z): return 40 * (1 - z / 260) ** 2.1 + 3.2 if z < 250 else 3.2 * (1 - (z - 250) / 90) + .6
    lv = [0]; 
    while lv[-1] < 248: lv.append(lv[-1] + max(6.5, 17 * (1 - lv[-1] / 300)))
    def bar(a, b, r, m): mb.cyl(a, b, r, r, 5, m, cap=False)
    for i, (z0, z1) in enumerate(zip(lv[:-1], lv[1:])):
        h0, h1 = half(z0), half(z1); m = 0 if (i // 2) % 2 == 0 else 1; r = .30 + 1.0 * (1 - z0 / 260); c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        for k in range(4):
            a, b = c[k], c[(k + 1) % 4]; A0 = np.array([a[0] * h0, a[1] * h0, z0]); A1 = np.array([a[0] * h1, a[1] * h1, z1]); B0 = np.array([b[0] * h0, b[1] * h0, z0]); B1 = np.array([b[0] * h1, b[1] * h1, z1])
            bar(A0, A1, r, m); bar(A1, B1, r * .5, m)
            if z0 > 28: bar(A0, B1, r * .42, m); bar(B0, A1, r * .42, m)
            else: bar(A1, (B0 * .25 + A0 * .75) * [1, 1, 0] + [0, 0, z0 + (z1 - z0) * .3], r * .4, m)
    for z, w, h in ((118, 2 * half(118) + 11, 11), (222, 2 * half(222) + 7, 7)):
        mb.box((0, 0, z), (w, w, h), 1); mb.box((0, 0, z), (w + .3, w + .3, h * .42), 2)
    mb.cyl((0, 0, 248), (0, 0, 300), 1.7, 1.1, 8, 0); mb.cyl((0, 0, 300), (0, 0, H), .9, .25, 8, 1); mb.box((0, 0, H), (1.6, 1.6, 1.6), 3); mb.box((0, 0, 4), (46, 46, 8), 1)
    warm = lambda n, c: m_plain(n, c, .45, emit=(1, .33, .10) if c[0] > c[1] * 2 else (1, .62, .34), estr=.55, powered=True)
    return mb.mesh('tower', [warm('tw_red', (.62, .07, .02)), warm('tw_white', (.75, .72, .68)), m_plain('tw_win', (.1, .1, .1), .3, emit=(1, .85, .6), estr=5.0, powered=True), m_plain('aviation', (.3, 0, 0), .5, emit=(1, .04, .02), estr=14.0, powered=True)])
def hwy_x(y): return -190 + .10 * y + 26 * math.sin(y / 260)
def make_highway(y0=-1500, y1=1500, step=20, z=17.0):
    mb = MB(); ys = np.arange(y0, y1 + 1, step); sec = np.array([[-11, 0], [-11, 1.2], [-10.6, 1.2], [-10.6, .1], [10.6, .1], [10.6, 1.2], [11, 1.2], [11, 0], [7, -1.9], [-7, -1.9]])
    rings = [[[hwy_x(y) + p[0], y, z + p[1]] for p in sec] for y in ys]; mb.loft(rings, 0)
    for y in ys[::2]: mb.box((hwy_x(y), y, (z - 1.9) / 2), (2.6, 2.6, z - 1.9), 0); mb.box((hwy_x(y), y, z - 2.6), (15, 2.8, 1.6), 0, .9)
    rng = np.random.default_rng(3)
    for y in np.arange(y0, y1, 4.0):
        for lane, col in ((-7.4, 1), (-3.9, 1), (3.9, 2), (7.4, 2)):
            if rng.random() < .22: mb.box((hwy_x(y) + lane, y, z + .75), (1.5, .35, .28), col); mb.box((hwy_x(y) + lane, y + (2.2 if col == 1 else -2.2), z + .8), (1.8, 4.2, 1.1), 3, .85)
    return mb.mesh('hwy', [m_plain('hwyconc', (.30, .29, .28), .75, noise=.3), m_plain('hl', (.1, .1, .1), .4, emit=(1, .9, .72), estr=22.0, powered=True), m_plain('tl', (.1, 0, 0), .4, emit=(1, .05, .02), estr=12.0, powered=True), m_plain('carp', (.08, .09, .1), .25, .3, coat=.5)])

# ------------------------------------------------------------------ sky
SKY = {'zen': (.004, .008, .020), 'hor': (.013, .021, .040), 'glow': (.105, .048, .030), 'glow_dir': (0, 1, 0), 'glow_amt': 1.0, 'cloud': .6, 'cloud_lit': (.030, .034, .050), 'stars': .5,
       'sun_dir': (0, 1, .4), 'sun_r': .05, 'ecl': 0.0, 'corona': (1.0, .80, .52), 'amb': (.030, .042, .075), 'amb_s': 1.0, 'moon': 0.0, 'under': (.02, .02, .03), 'rot': 0.0}
class Sky:
    def __init__(s, **kw):
        w = bpy.data.worlds.new('SKY'); bpy.context.scene.world = w
        try: w.use_nodes = True
        except Exception: pass
        g = G(w.node_tree); s.v = {}
        for k, v in SKY.items():
            if isinstance(v, tuple):
                n = g.n('ShaderNodeCombineXYZ'); [setattr(n.inputs[i], 'default_value', v[i]) for i in range(3)]; s.v[k] = S(g, n.outputs[0])
            else: s.v[k] = g.val(v)
        q = s.v; d = g.vec('SCALE', g.geo('Incoming'), -1.0); x, y, z = g.sep(d); up = z.max(0.0)
        base = g.mix(up ** .42, q['hor'], q['zen'])
        gl = ((g.vec('DOT_PRODUCT', d, q['glow_dir'])).max(0.0) ** 2.5) * ((-(up * 6.5)).exp()) * q['glow_amt']
        base = g.vec('ADD', base, g.scale(q['glow'], gl))
        # clouds on a plane
        den = up + .09; cp = g.xyz(x / den + q['rot'], y / den, q['rot'] * .4); cn = g.noise(cp, .62, 6.0, .58, .4); cl = cn.smooth(.46, .74) * q['cloud'] * up.smooth(.0, .09)
        cd = g.mix(cn.smooth(.52, .82), q['cloud_lit'], g.scale(q['zen'], .55)); base = g.mix(cl, base, g.vec('ADD', cd, g.scale(q['glow'], gl * .8)))
        st = g.voro(d, 190.0, out='Distance'); sr = g.white(g.vec('SCALE', g.voro(d, 190.0, out='Position'), 190.0)) if False else g.noise(d, 90.0, 0.0)
        base = g.vec('ADD', base, g.scale((.8, .9, 1.0), (st < .07) * (sr > .56) * q['stars'] * (1.0 - cl) * up.smooth(.02, .3) * 1.4))
        # black sun: dark disc, white-gold rim, streaming corona
        sd = g.vec('NORMALIZE', q['sun_dir']); c = g.vec('DOT_PRODUCT', d, sd); ang = g.math('ARCCOSINE', c.min(.999999)); rr = ang / q['sun_r']
        tang = g.vec('NORMALIZE', g.vec('SUBTRACT', d, g.vec('SCALE', sd, c)))
        fl = g.noise(g.vec('ADD', g.vec('SCALE', tang, 2.3), g.xyz(0.0, 0.0, q['rot'] * 6.0)), 1.6, 5.0, .62); fine = g.noise(g.vec('ADD', g.vec('SCALE', tang, 9.0), g.xyz(0.0, q['rot'] * 9.0, 0.0)), 1.4, 3.0, .6)
        e = (rr - 1.0).max(0.0); rim = (-(e * 22.0)).exp() * 7.0; mid = (-(e * (1.6 + 4.6 * fl))).exp() * (.25 + 1.1 * fine) * .62; wide = (-(e * .35)).exp() * .040
        cor = g.vec('ADD', g.scale((1.0, .97, .90), rim), g.scale(q['corona'], mid + wide)); disc = rr.smooth(.985, 1.0)
        base = g.mix(q['ecl'] * (1.0 - disc), g.vec('ADD', base, g.scale(cor, q['ecl'] * disc)), (0, 0, 0))
        # pale moon (only when 'moon' > 0) shares sun_dir
        cr = g.noise(d, 26.0, 4.0, .6); moon = (1.0 - rr.smooth(.97, 1.0)) * q['moon']
        base = g.vec('ADD', g.scale(base, 1.0 - moon.sat()), g.scale((.95, .92, .82), moon * (.35 + 1.1 * cr))); base = g.vec('ADD', base, g.scale((.30, .34, .42), (-(e * .9)).exp() * q['moon'] * .10))
        # haze: the horizon melts into the same colour the distance fog uses, so ground and sky meet without a seam
        gb = glob(g); fg = (g.vec('DOT_PRODUCT', d, gb['glow_dir']).max(0.0)) ** gb['glow_pow']; hz = g.mix(fg, gb['fog_a'], gb['fog_b']); base = g.mix(g.mix((gb['fog_density'] * 4000.0).sat(), z.smooth(-.06, .0), z.smooth(-.004, .16)), g.mix((gb['fog_density'] * 4000.0).sat(), q['under'], hz), base)
        bg = g.n('ShaderNodeBackground'); g.put(bg.inputs[0], base); am = g.n('ShaderNodeBackground')
        g.put(am.inputs[0], g.mix((z * .5 + .5).sat(), g.scale(q['amb'], .55), q['amb'])); g.put(am.inputs[1], q['amb_s'])
        cg = g.math('MAXIMUM', g.path(), g.path('Is Glossy Ray')); g.out(g.mixs(cg, S(g, am.outputs[0]), S(g, bg.outputs[0])), 'ShaderNodeOutputWorld')
        w.cycles.sampling_method = 'NONE'; s.set(**kw)
    def set(s, **kw):
        for k, v in kw.items():
            n = s.v[k].v.node
            if isinstance(SKY[k], tuple):
                for i in range(3): n.inputs[i].default_value = float(v[i])
            else: n.outputs[0].default_value = float(v)
