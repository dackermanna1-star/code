"""Little Soviet rooms, rendered once in Cycles, used as parallax interiors behind every window."""
import sys, os, numpy as np, bl, bpy
from core import *
OUT = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/rooms/'; os.makedirs(OUT, exist_ok=True)


def tex(name, rgb): return bl.solidmat(name, rgb)


def pattern(i, a, b):
    """Wallpaper / carpet via shader nodes."""
    m = bpy.data.materials.new('wp%d' % i); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); d = nt.nodes.new('ShaderNodeBsdfDiffuse'); g = nt.nodes.new('ShaderNodeTexWave' if i % 3 == 0 else 'ShaderNodeTexVoronoi' if i % 3 == 1 else 'ShaderNodeTexMagic'); c = nt.nodes.new('ShaderNodeTexCoord'); r = nt.nodes.new('ShaderNodeMix'); r.data_type = 'RGBA'
    g.inputs['Scale'].default_value = [9, 7, 6][i % 3]; nt.links.new(c.outputs['Object'], g.inputs['Vector']); nt.links.new(g.outputs[1 if i % 3 != 1 else 0], r.inputs[0]); r.inputs[6].default_value = (*a, 1); r.inputs[7].default_value = (*b, 1); nt.links.new(r.outputs[2], d.inputs[0]); nt.links.new(d.outputs[0], o.inputs[0]); return m


def room(i):
    sc = bl.reset(); r = np.random.default_rng(40 + i); M0 = {}
    def box(x0, x1, y0, y1, z0, z1, mat): me = Mesh('b'); me.box(WORLD, x0, x1, -y1, -y0, z0, z1); d = me.done(); return bl.mesh('b', d['v'], d['i'], d['n'], mat)
    W, D, H = 3.2, 4.4, 2.55; store = i >= 12
    if store: W, D, H = 7.0, 6.0, 2.8
    wa = [(.55, .46, .33), (.48, .52, .42), (.58, .50, .42), (.42, .48, .55), (.60, .55, .40), (.55, .40, .36)][i % 6]; wp = pattern(i, wa, tuple(v * .78 for v in wa)) if not store else tex('w', (.72, .74, .72)); cl, fl = tex('c', (.8, .79, .75)), tex('f', (.30, .18, .10) if not store else (.5, .5, .48))
    box(-W / 2, W / 2, D, D + .1, 0, H, wp); box(-W / 2 - .1, -W / 2, 0, D, 0, H, wp); box(W / 2, W / 2 + .1, 0, D, 0, H, wp); box(-W / 2, W / 2, 0, D, H, H + .1, cl); box(-W / 2, W / 2, 0, D, -.1, 0, fl)
    wood = tex('wood', [(.22, .11, .05), (.34, .20, .10), (.16, .09, .05), (.42, .30, .18)][i % 4]); wh = tex('wh', (.75, .75, .73)); dk = tex('dk', (.03, .03, .035))
    if store:
        cols = [tex('g%d' % k, c) for k, c in enumerate([(.7, .08, .06), (.8, .62, .06), (.08, .25, .6), (.1, .45, .15), (.8, .8, .78), (.55, .25, .08), (.75, .35, .45), (.05, .4, .5)])]
        def shelf(x0, x1, y0, dep):
            for z in np.arange(.15, 2.2, .40):
                box(x0, x1, y0, y0 + dep, z - .03, z, wh); x = x0 + .03
                while x < x1 - .1:
                    w = r.uniform(.06, .17); h = r.uniform(.12, .31); n = r.integers(1, 5); c, c2 = cols[r.integers(0, 8)], cols[r.integers(0, 8)]
                    for k in range(n):
                        if x + k * w < x1 - w: a = x + k * w; box(a, a + w * .92, y0 + .02, y0 + dep * .7, z, z + h, c); box(a + w * .08, a + w * .84, y0 + .012, y0 + .02, z + h * .22, z + h * .62, c2 if r.random() < .5 else wh); box(a + w * .2, a + w * .7, y0 + .008, y0 + .012, z + h * .34, z + h * .46, c)
                    x += n * w + .015
        shelf(-3.3, 3.3, D - .5, .45); shelf(-3.1, -1.1, 2.6, .5); shelf(1.0, 3.2, 2.4, .5)
        if i != 14: box(-1.6, 1.8, 1.3, 1.9, 0, .95, wh); box(-.3, .05, 1.35, 1.7, .95, 1.25, dk)
        em = bl.solidmat('e', (.93, .97, 1), 9)
        for y in (1.2, 2.8, 4.6): box(-2.6, 2.6, y, y + .14, H - .07, H - .04, em)
    else:
        k = i % 6
        if k in (0, 3): box(-W / 2, -W / 2 + .5, 1.0, 3.2, 0, 2.2, wood); [box(-W / 2 + .5, -W / 2 + .52, 1.05 + a * .55, 1.55 + a * .55, .1, 2.1, tex('d', (.28, .16, .08))) for a in range(4)]
        if k in (1, 4): box(-1.3, .6, D - .45, D, 0, 2.25, wood); [box(-1.25 + a * .46, -.85 + a * .46, D - .47, D - .44, .9 + b * .42, 1.25 + b * .42, tex('b%d%d' % (a, b), tuple(r.uniform(.1, .6, 3)))) for a in range(4) for b in range(3)]
        if k in (0, 2, 5): box(-1.0, 1.1, D - .03, D, 1.0, 2.2, pattern(30 + i, (.38, .05, .04), (.50, .34, .14)))             # the carpet belongs on the wall
        if k in (2, 5, 0): box(-1.1, 1.1, D - 1.0, D - .1, 0, .45, tex('so', (.30, .22, .14))); box(-1.1, 1.1, D - .3, D - .1, .4, .85, tex('so2', (.28, .20, .13)))
        if k in (1, 3): box(.5, 1.5, 2.6, 3.2, 0, .6, wood); box(.6, 1.45, 2.8, 2.9, .65, 1.2, dk); box(.64, 1.41, 2.79, 2.8, .69, 1.16, bl.solidmat('tv', (.25, .45, 1.), 2.2))
        if k == 4: box(-W / 2, -W / 2 + .6, .8, 3.0, 0, .88, wh); box(-W / 2, -W / 2 + .35, .8, 3.0, 1.45, 2.15, wh); box(W / 2 - .62, W / 2, 2.6, 3.25, 0, 1.75, wh)
        box(.9, 1.35, D - .02, D, 1.2, 1.75, tex('pic', (.25, .3, .2))) if k in (1, 4) else None
        warm = [(1, .62, .30), (1, .70, .40), (1, .56, .24), (.95, .88, .74), (1, .66, .34), (1, .74, .48)][k]; l = bpy.data.lights.new('l', 'POINT'); l.energy = 62; l.color = warm; l.shadow_soft_size = .14; o = bpy.data.objects.new('l', l); o.location = (0, 2.1, H - .5); sc.collection.objects.link(o); me = Mesh('s'); me.lathe(Frame((0, 2.1, H - .42)), [(.05, -.09), (.20, .0), (.10, .12), (.02, .14)], 16); d = me.done(); bl.mesh('s', d['v'], d['i'], d['n'], bl.solidmat('sh', warm, 7)); me = Mesh('s2'); me.rod((0, 2.1, H - .3), (0, 2.1, H), .01); d = me.done(); bl.mesh('r', d['v'], d['i'], d['n'], dk)
    bl.world(sc, (.5, .6, .8), .02); bl.camera(sc, (0, -1.9 if not store else -2.6, 1.35), (0, 2, 1.35), 76 if not store else 88, (768, 768) if store else (384, 384)); sc.cycles.samples = 28 if store else 40; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.3
    sc.render.filepath = OUT + '%02d.png' % i; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for i in map(int, sys.argv[1:]): room(i)
