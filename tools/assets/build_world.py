"""Miller's Last Stop: geometry, colliders, product slots, lights and anchors. Writes world.blend for bake_world.py.
usage: blender -b --python build_world.py -- <propsdir> <fontsdir> <repo> <out.blend>"""
import bpy, sys, os, math, json, random, struct
bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from geo import Geo, Vector, Matrix, TILE
PROPDIR, FONTS, REPO, OUT = sys.argv[sys.argv.index('--') + 1:][:4]
R = random.Random(1957); A = json.load(open(f'{REPO}/assets/tex/signs.json')); G = Geo()
I, E_, D, GL = 'int', 'ext', 'dyn:', 'glass'
props, cols, slots, doors, lights, anchors, pivots, rooms = [], [], [], [], [], {}, {}, []
W = (1, 1, 1); ALU = (.62, .62, .6); CREAM = (.86, .82, .7); DK = (.09, .09, .1); RED = (.42, .07, .055); STEEL = (.75, .75, .74); BEIGE = (.74, .69, .56)
def face(dx, dy): return math.atan2(dx, -dy)
def prop(n, x, y, z=0, rot=0, s=1, id=None, solid=None):
    props.append(dict(n=n, x=x, y=y, z=z, r=rot, s=s, id=id))
    if solid: col(x - solid[0] / 2, y - solid[1] / 2, x + solid[0] / 2, y + solid[1] / 2, z, z + solid[2])
def col(x0, y0, x1, y1, z0=0, z1=3, tag=None): cols.append([round(v, 3) for v in (min(x0, x1), min(y0, y1), z0, max(x0, x1), max(y0, y1), z1)] + ([tag] if tag else []))
def node(n, x, y, z): pivots[D + n] = (x, y, z); return D + n
def light(g, kind, p, size, e, c, rot=(0, 0, 0), spread=None): lights.append(dict(g=g, k=kind, p=p, s=size, e=e, c=c, r=rot, sp=spread))
def anchor(n, x, y, z=0, r=0): anchors[n] = (x, y, z, r)
def sign(g, name, c, w, h, n, **k): G.sign(g, 'signs', A, name, c, w, h, n, **k)
COOL, WARM = (.9, 1, .93), (1, .74, .46)

# ---------------------------------------------------------------- shell
SX0, SX1, SY1, CZ = -7.5, 7.5, 9.2, 3.0; BZ = 2.7
FW = [(-7.0, -4.35, .78, 2.5), (-4.15, -1.5, .78, 2.5), (.35, 2.85, 0, 2.5), (3.3, 5.2, .78, 2.5), (5.4, 7.1, .78, 2.5)]  # front openings
def room(n, x0, y0, x1, y1): rooms.append((n, x0, y0, x1, y1))
room(1, SX0, 0, SX1, SY1); room(2, -7.5, 9.2, -3.65, 10.2); room(2, -7.5, 10.2, -1.05, 15); room(5, -1.05, 10.2, 5.45, 11.55); room(3, -1.05, 11.55, 2.35, 15); room(4, 2.35, 11.55, 5.45, 15); room(6, 5.45, 9.2, 7.5, 11.75); room(7, 5.45, 11.75, 7.5, 15); room(8, -11, 10.6, -7.6, 14.6); room(9, -3.65, 9.2, 4.05, 10.1)
DE, DR = (-7.1, -6.15, 0, 2.08), (-7.0, -6.0, 0, 2.08); DS, DO, DB, DH, DT, DX = (10.42, 11.34, 0, 2.05), (.75, 1.67, 0, 2.05), (3.05, 3.97, 0, 2.05), (10.42, 11.34, 0, 2.05), (6.0, 6.88, 0, 2.05), (12.0, 13.05, 0, 2.05)
HALL = (5.55, 7.4, 0, 2.45); COOLER = (-3.6, 4.0, 0, 2.52)
# floors and ceilings
G.rect(I, 'tile_floor', 'z', 0, 1, SX0, SX1, 0, SY1); G.rect(I, 'tile_floor', 'z', 0, 1, 5.55, 7.4, SY1, 11.7); G.rect(I, 'concrete', 'z', 0, 1, -7.5, -3.65, SY1, 10.2); G.rect(I, 'concrete', 'z', 0, 1, -7.5, 5.45, 10.2, 15)
G.rect(I, 'tile_floor', 'z', 0, 1, 5.5, 7.4, 11.7, 15, col=(.8, .85, .85)); G.rect(I, 'wood_old', 'z', -.02, 1, -10.9, -7.5, 10.7, 14.5)
G.rect(I, 'ceiling', 'z', CZ, -1, SX0, SX1, 0, SY1)
for a in [(-7.5, -3.65, 9.2, 10.2), (-7.5, -1.1, 10.2, 15), (-1.0, 5.4, 10.2, 11.5), (-1, 2.3, 11.6, 15), (2.4, 5.4, 11.6, 15), (5.5, 7.4, 9.2, 11.7), (5.5, 7.4, 11.8, 15)]: G.rect(I, 'ceiling', 'z', BZ, -1, *a, col=(.9, .88, .84))
G.rect(I, 'wood_old', 'z', 2.3, -1, -10.9, -7.7, 10.7, 14.5)
WP = (.98, .97, .92); W2 = (.86, .9, .84); WG = (.8, .84, .76)
def two(ax, pos, a0, a1, z1, holes, m0, m1, c0=W, c1=W, t=.05, g=I):  # partition: side facing -axis uses m0, side facing +axis uses m1
    G.wall(g, m0, ax, pos - t, -1, a0, a1, 0, z1, holes, c0); G.wall(g, m1, ax, pos + t, 1, a0, a1, 0, z1, holes, c1)
    for h in holes: G.reveal(g, 'paint', ax, pos - t, pos + t, h, (.55, .5, .42))
    spans = []; e = sorted([(max(a0, h[0]), min(a1, h[1])) for h in holes if h[2] < 1]); a = a0
    for h0, h1 in e: spans.append((a, h0)); a = h1
    spans.append((a, a1))
    for s0, s1 in spans:
        if s1 - s0 > .02: col(*((s0, pos - t, s1, pos + t) if ax == 'y' else (pos - t, s0, pos + t, s1)))
# store walls (front wall is handled with the facade)
G.wall(I, 'plaster', 'y', 0, 1, SX0, SX1, 0, CZ, FW, WP); G.wall(I, 'plaster', 'x', SX0, 1, 0, SY1, 0, CZ, col=WP); G.wall(I, 'plaster', 'x', SX1, -1, 0, SY1, 0, CZ, col=WP)
G.wall(I, 'plaster', 'y', SY1, -1, SX0, SX1, 0, CZ, [DE, HALL, COOLER], WP)
for h in (DE,): G.reveal(I, 'paint', 'y', SY1, SY1 + .1, h, (.55, .5, .42))
G.reveal(I, 'plaster', 'y', SY1, SY1 + .1, HALL, WP)
for a, b in ((-7.5, -7.1), (-6.15, -3.6), (4.0, 5.55), (7.4, 7.5)): col(a, SY1, b, SY1 + .1)
col(-3.6, SY1 - .02, 4.0, 10.1); col(SX0 - .2, -.2, SX0, 12.0); col(SX0 - .2, 13.05, SX0, 15.2); col(SX1 - .1, SY1, SX1 + .2, 15.2); col(SX1, -.2, SX1 + .2, SY1 + .1)
for a, b in ((-7.7, .3), (2.9, 7.7)): col(a, -.2, b, 0)
# baseboard + dado rail in the store
for seg in [('y', .012, 1, -7.5, .35), ('y', .012, 1, 2.85, 7.5), ('x', SX1 - .012, -1, 0, SY1), ('x', SX0 + .012, 1, 0, SY1)]: G.rect(I, 'paint', seg[0], seg[1], seg[2], seg[3], seg[4], 0, .11, (.2, .15, .11))
G.rect(I, 'paint', 'y', SY1 - .012, -1, -6.15, -3.6, 0, .11, (.2, .15, .11)); G.rect(I, 'paint', 'y', SY1 - .012, -1, 4.0, 5.55, 0, .11, (.2, .15, .11))
for ax, p, f, a0, a1 in [('x', SX1 - .004, -1, 0, SY1), ('x', SX0 + .004, 1, 0, SY1)]: G.rect(I, 'paint', ax, p, f, a0, a1, 2.42, 2.62, RED)
G.rect(I, 'paint', 'y', SY1 - .004, -1, 4.0, 7.5, 2.52, 2.7, RED); G.rect(I, 'paint', 'y', SY1 - .004, -1, -7.5, -3.6, 2.52, 2.7, RED)
# back rooms
G.wall(I, 'plaster_dirty', 'y', SY1 + .1, 1, -7.5, -3.65, 0, BZ, [DE], WG); two('x', -3.65, SY1 + .1, 10.15, BZ, [], 'plaster_dirty', 'plaster', WG)
two('y', 10.2, -3.65, 5.4, BZ, [], 'plaster', 'plaster_dirty', WG, WG); G.wall(I, 'brick', 'x', -7.5, 1, SY1 + .1, 15, 0, BZ, [DX], (.8, .78, .76)); G.wall(I, 'brick', 'y', 15, -1, -7.5, -1.1, 0, BZ, [DR], (.8, .78, .76))
two('x', -1.05, 10.25, 15, BZ, [DS], 'plaster_dirty', 'plaster_dirty', WG, WG); two('y', 11.55, -1, 5.4, BZ, [DO, DB], 'plaster_dirty', 'plaster', WG, W2); two('x', 2.35, 11.6, 15, BZ, [], 'wood_panel', 'plaster', W, W2)
two('x', 5.45, SY1 + .1, 11.7, BZ, [DH], 'plaster_dirty', 'plaster', WG, WP); two('x', 5.45, 11.7, 15, BZ, [], 'plaster', 'tile_wall', W2, W); two('y', 11.75, 5.5, 7.4, BZ, [DT], 'plaster', 'tile_wall', WP, W)
G.wall(I, 'plaster', 'x', 7.4, -1, SY1 + .1, 11.7, 0, BZ, col=WP); G.wall(I, 'plaster_dirty', 'x', 7.4, -1, 11.8, 15, 1.5, BZ, col=W2); G.wall(I, 'tile_wall', 'x', 7.39, -1, 11.8, 15, 0, 1.5)
G.wall(I, 'wood_panel', 'y', 15, -1, -1, 2.3, 0, BZ, [(-.6, .5, 1.45, 2.2)]); G.wall(I, 'plaster', 'y', 15, -1, 2.4, 5.4, 0, BZ, [(3.3, 4.5, 1.2, 2.2)], W2); G.wall(I, 'tile_wall', 'y', 15, -1, 5.5, 7.4, 0, BZ, [(6.2, 6.8, 1.9, 2.35)])
for h in [(-.6, .5, 1.45, 2.2), (3.3, 4.5, 1.2, 2.2), (6.2, 6.8, 1.9, 2.35), DR]: G.reveal(I, 'paint', 'y', 15, 15.2, h, (.5, .47, .4))
col(-7.7, 15, -7.0, 15.2); col(-6.0, 15, 7.7, 15.2)
# hidden room (the old garage bay): bricked up, papered with the missing
G.wall(I, 'brick', 'x', -10.9, 1, 10.7, 14.5, 0, 2.3, col=(.7, .62, .58)); G.wall(I, 'brick', 'y', 10.7, 1, -10.9, -7.7, 0, 2.3, col=(.7, .62, .58)); G.wall(I, 'brick', 'y', 14.5, -1, -10.9, -7.7, 0, 2.3, col=(.7, .62, .58)); G.wall(I, 'brick', 'x', -7.7, -1, 10.7, 14.5, 0, 2.3, [DX], (.7, .62, .58)); G.reveal(I, 'wood_old', 'x', -7.7, -7.5, DX)
for c in [(-11.1, 10.5, -10.9, 14.7), (-11, 10.5, -7.6, 10.7), (-11, 14.5, -7.6, 14.7)]: col(*c)

# ---------------------------------------------------------------- ceiling fixtures
def troffer(x, y, z, w, d, room_g, e, grp='A', c=COOL):
    G.box(I, 'paint', (x - w / 2 - .03, y - d / 2 - .03, z - .05), (x + w / 2 + .03, y + d / 2 + .03, z), (.8, .8, .76), skip='t'); G.rect(I, f'light_{room_g}', 'z', z - .052, -1, x - w / 2, x + w / 2, y - d / 2, y + d / 2, uv=(0, 0, 1, 1)); light(grp, 'AREA', (x, y, z - .07), (w, d), e, c)
for x in (-5.7, -2.0, 1.7, 5.4):
    for y in (1.5, 4.7, 7.9): troffer(x, y, CZ, 1.2, .3, 'store', 34)
for x, y, r in [(-5.4, 12.6, 'storage'), (-2.6, 12.6, 'storage'), (-6.6, 9.8, 'storage'), (2.2, 10.85, 'corridor'), (.65, 13.2, 'office'), (3.9, 13.2, 'break'), (6.45, 10.5, 'hall'), (6.45, 13.4, 'bath')]: troffer(x, y, BZ, 1.2 if r != 'bath' else .6, .16 if r != 'office' else .3, r, {'storage': 17, 'corridor': 12, 'office': 20, 'break': 20, 'hall': 15, 'bath': 14}[r], c=(1, .95, .78) if r in ('storage', 'corridor') else COOL)
G.lathe(I, 'light_hidden', (-9.3, 12.6, 1.98), [(.0, 0), (.028, .02), (.034, .05), (.018, .09), (.014, .11)], 10); G.cyl(I, 'rubber', (-9.3, 12.6, 2.3), (-9.3, 12.6, 2.09), .006, n=5, col=DK); light('A', 'POINT', (-9.3, 12.6, 1.95), .05, 26, (1, .55, .22))
for x, y in ((2.0, 3.2), (-2.6, 6.4), (5.4, 6.3)): G.box(I, 'paint', (x - .3, y - .3, CZ - .012), (x + .3, y + .3, CZ), (.75, .74, .7), skip='t'); [G.box(I, 'paint', (x - .27, y - .26 + i * .075, CZ - .02), (x + .27, y - .23 + i * .075, CZ - .012), (.4, .4, .38), skip='t') for i in range(7)]

# ---------------------------------------------------------------- checkout
CTX0, CTX1 = -4.45, -3.75
G.box(I, 'wood_panel', (CTX0 + .04, .5, .1), (CTX1 - .04, 4.36, .92)); G.box(I, 'paint', (CTX0 + .07, .53, 0), (CTX1 - .08, 4.33, .1), DK, skip='tb'); G.box(I, 'wood_dark', (CTX0, .45, .92), (CTX1 + .02, 4.42, .965), ch=.008, skip='')
G.box(I, 'wood_panel', (-6.25, 3.86, .1), (CTX0 + .04, 4.36, .92)); G.box(I, 'wood_dark', (-6.3, 3.8, .92), (CTX0, 4.42, .965), ch=.008, skip=''); G.box(I, 'paint', (-6.2, 3.9, 0), (CTX0, 4.32, .1), DK, skip='tb')
for z in (.35, .62): G.box(I, 'wood_shelf', (CTX0 - .001, .55, z), (CTX0 + .03, 3.7, z + .02))
G.box(I, 'steel', (CTX1 - .02, .45, .9), (CTX1 + .025, 4.42, .925), STEEL)
col(CTX0, 0, CTX1 + .02, 4.42, 0, 1.0, 'counter'); col(-6.3, 3.8, CTX0, 4.42, 0, 1.0, 'counter')
G.box(I, 'paint', (-4.42, 1.55, .965), (-4.02, 1.95, .985), (.16, .16, .17), ch=.006); G.rect(I, 'chrome', 'z', .986, 1, -4.37, -4.07, 1.6, 1.9, (.05, .05, .06)); G.rect(I, 'light_scanner', 'z', .9875, 1, -4.36, -4.08, 1.745, 1.755, uv=(0, 0, 1, 1)); anchor('scanner', -4.22, 1.75, 1.0)
prop('register', -4.12, 2.95, .965, face(-1, 0), 1, 'register'); anchor('register', -4.12, 2.95, 1.15); anchor('clerk', -5.15, 2.3, 0, face(1, 0)); anchor('counter_items', -4.0, 1.1, .967); anchor('bagging', -4.0, 2.2, .967); anchor('customer', -3.2, 2.05, 0, face(-1, 0))
G.box(I, 'plastic', (-3.98, 3.42, .965), (-3.84, 3.62, 1.12), DK, ch=.01); sign(I, 'p_card', (-3.835, 3.52, 1.045), .17, .11, (1, 0, 0)); G.box(I, 'paint', (-4.3, 3.6, .965), (-4.02, 3.95, 1.24), (.72, .7, .62), ch=.01); sign(I, 'p_lotto', (-4.018, 3.775, 1.1), .2, .24, (1, 0, 0)); sign(I, 'atm', (-3.752, 2.95, .84), .3, .11, (1, 0, 0))
G.cyl(I, 'plastic', (-3.9, 2.55, .965), (-3.9, 2.55, 1.06), .035, col=(.2, .28, .45), caps='1'); [G.cyl(I, 'plastic', (-3.9 + .01 * i, 2.55, 1.0), (-3.905 + .024 * i, 2.55 + .012 * i, 1.13), .004, n=5, col=c) for i, c in enumerate([(.1, .1, .5), (.6, .1, .1), (.1, .1, .1)])]
# candy rack on the customer side
CR = CTX1 + .02
G.rect(I, 'paint', 'x', CR + .001, 1, .55, 2.55, .08, .9, (.3, .27, .24))
for i, (z, d) in enumerate([(.16, .32), (.4, .27), (.62, .22)]):
    G.box(I, 'wood_shelf', (CR, .55, z), (CR + d, 2.55, z + .018), skip=''); sign(I, 'tags', (CR + d + .002, 1.05, z + .006), 1.0, .036, (1, 0, 0)); sign(I, 'tags', (CR + d + .002, 2.05, z + .006), 1.0, .036, (1, 0, 0), crop=(.1, 0, 1, 1)); G.box(I, 'chrome', (CR + d, .55, z + .03), (CR + d + .006, 2.55, z + .038), STEEL, skip='')
for y in (.53, 2.55): G.box(I, 'wood_shelf', (CR, y, .06), (CR + .33, y + .02, .82), skip='')
col(CR, .5, CR + .33, 2.6, 0, .85)
def facing(p, x, y, z, dx, dy, n, s, gap=.004): slots.append(dict(p=p, x=x, y=y, z=z, dx=dx, dy=dy, n=n, s=s))
SZ = {}
import re
for m in re.finditer(r"P\('(\w+)', .*?, ([\d.]+), '(\w+)', \[([\d., ]+)\]", open(f'{REPO}/src/data/products.js').read()): SZ[m[1]] = [float(v) for v in m[4].split(',')]
def row(prods, x0, y0, ux, uy, L, z, dx, dy, depth, s, H=9, lay=None):
    """fill a shelf front of length L starting at (x0,y0) running along (ux,uy); items face (dx,dy)"""
    n = len(prods); a = .01; k = 0
    while a < L:
        p = prods[min(n - 1, int(a / L * n))]; w, h, d = SZ[p]
        if h > H: h = H
        if a + w > L: break
        c = a + w / 2; facing(p, x0 + ux * c, y0 + uy * c, z, dx, dy, max(1, min(3, int(depth / (d + .006)))), s); a += w + .012 + R.random() * .006; k += 1
for z, pr, d in [(.178, ['rocket', 'moon', 'buck', 'mints'], .3), (.418, ['grubs', 'buck', 'rocket', 'moon'], .25), (.638, ['gum', 'mints', 'gum', 'lighter'], .2)]: row(pr, CR + d - .01, .57, 0, 1, 1.96, z, 1, 0, d, 'candy')
# back counter and cigarettes behind the clerk
G.box(I, 'wood_panel', (SX0, .5, .08), (-7.02, 4.6, .88)); G.box(I, 'wood_dark', (SX0, .45, .88), (-6.98, 4.65, .92), ch=.006, skip=''); col(SX0, .4, -6.98, 4.65, 0, .92)
for y in (.5, 1.52, 2.54, 3.56): G.rect(I, 'paint', 'x', -7.018, 1, y + .03, y + .99, .14, .84, (.36, .25, .16)); G.box(I, 'chrome', (-7.018, y + .46, .7), (-7.0, y + .56, .715), STEEL)
G.box(I, 'paint', (SX0, .7, 1.12), (-7.28, 3.5, 2.36), (.24, .09, .07), skip='r'); G.rect(I, 'paint', 'x', -7.47, 1, .72, 3.48, 1.14, 2.2, (.12, .1, .1)); sign(I, 'cold', (-7.278, 2.1, 2.28), .01, .01, (1, 0, 0)); G.box(I, 'light_cig', (-7.31, .74, 2.18), (-7.28, 3.46, 2.2)); light('A', 'AREA', (-7.27, 2.1, 2.17), (2.6, .05), 5, (1, .93, .8), (0, math.radians(35), math.radians(90)))
for i in range(7):
    z = 1.15 + i * .145; G.box(I, 'chrome', (-7.47, .73, z), (-7.33, 3.47, z + .006), (.5, .5, .5), skip=''); row([['reds'], ['reds', 'lights'], ['lights', 'reds'], ['menthol', 'lights'], ['stag', 'menthol'], ['stag', 'reds'], ['lights', 'stag', 'menthol']][i], -7.335, .76, 0, 1, 2.7, z + .006, 1, 0, .06, 'cig')
sign(I, 'p_card', (-7.27, 2.1, 2.3), .01, .01, (1, 0, 0))
prop('radio', -7.24, 4.2, .92, face(1, -.25), .92, 'radio'); anchor('radio', -7.24, 4.2, 1.1); prop('clock', SX0 + .03, 4.6, 2.05, face(1, 0), 1, 'clock'); sign(I, 'calendar', (SX0 + .006, 4.05, 1.55), .3, .4, (1, 0, 0)); sign(I, 'note_list', (SX0 + .006, .55, 1.55), .16, .21, (1, 0, 0)); anchor('list', SX0 + .05, .55, 1.55)
# the working telephone (desk phone, separate handset)
def phone(g, x, y, z, r, wall=False, c=(.72, .66, .52)):
    g2 = node('handset_' + g, x, y, z + (.0 if wall else .075)); M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, 'Z')
    def B(gr, lo, hi, cc=c, ch=.008, m='plastic'):
        t = Geo(); t.box('t', m, lo, hi, cc, ch=ch, skip=''); b = t.b[('t', m)]; o = G._b(gr, m); n0 = len(o['v']); o['v'] += [tuple(M @ Vector(v)) for v in b['v']]; o['f'] += [tuple(n0 + i for i in f) for f in b['f']]; o['uv'] += b['uv']; o['c'] += b['c']; o['sm'] += b['sm']
    if wall:
        B(I, (-.1, 0, -.14), (.1, .05, .14)); B(I, (-.06, -.012, -.12), (.06, 0, -.0), (.5, .46, .38), .003); [B(I, (-.045 + i * .032, -.018, -.105 + j * .026), (-.022 + i * .032, -.012, -.088 + j * .026), (.86, .84, .78), .002) for i in range(3) for j in range(4)]
        B(D + 'handset_' + g, (-.105, -.055, .02), (-.05, -.0, .115)); B(D + 'handset_' + g, (.05, -.055, .02), (.105, -.0, .115)); B(D + 'handset_' + g, (-.105, -.075, .05), (.105, -.045, .09))
    else:
        B(I, (-.1, -.11, 0), (.1, .1, .045)); B(I, (-.09, .02, .045), (.09, .09, .062)); [B(I, (-.045 + i * .032, -.09 + j * .026, .045), (-.022 + i * .032, -.072 + j * .026, .052), (.9, .88, .82), .002) for i in range(3) for j in range(4)]
        B(D + 'handset_' + g, (-.11, .03, .062), (-.055, .085, .095)); B(D + 'handset_' + g, (.055, .03, .062), (.11, .085, .095)); B(D + 'handset_' + g, (-.11, .04, .088), (.11, .075, .112))
phone('desk', -7.2, 3.72, .92, face(1, 0)); anchor('phone', -7.2, 3.72, 1.0); phone('dead', 7.4, 10.35, 1.42, face(-1, 0), True, (.36, .3, .26)); anchor('deadphone', 7.32, 10.35, 1.45)
# bulletin board
G.box(I, 'cork', (-5.75, SY1 - .02, 1.05), (-4.0, SY1, 2.15), skip='k'); [G.box(I, 'wood_dark', a, b) for a, b in [((-5.8, SY1 - .035, 1.0), (-3.95, SY1, 1.05)), ((-5.8, SY1 - .035, 2.15), (-3.95, SY1, 2.2)), ((-5.8, SY1 - .035, 1.0), (-5.75, SY1, 2.2)), ((-4.0, SY1 - .035, 1.0), (-3.95, SY1, 2.2))]]
for n, x, z, w, h in [('f_cat', -5.5, 1.88, .2, .26), ('f_guitar', -5.2, 1.4, .21, .27), ('f_supper', -5.52, 1.36, .21, .27), ('f_wood', -4.22, 1.3, .22, .2), ('p_fair', -4.25, 1.8, .3, .4), ('f_lucy', -5.12, 1.86, .2, .27), ('f_boy', -4.55, 1.38, .2, .27)]: sign(I, n, (x, SY1 - .023 - R.random() * .002, z), w, h, (R.uniform(-.02, .02), -1, 0), up=(R.uniform(-.06, .06), 0, 1))
g = node('flyer_emily', -4.8, SY1 - .024, 1.62); sign(g, 'f_emily', (-4.8, SY1 - .025, 1.62), .22, .293, (0, -1, 0), up=(.03, 0, 1)); g = node('flyer_boone', -4.78, SY1 - .03, 1.6); sign(g, 'f_boone', (-4.78, SY1 - .03, 1.6), .23, .306, (0, -1, 0), up=(-.03, 0, 1)); anchor('board', -4.85, SY1 - .05, 1.6)

# ---------------------------------------------------------------- gondolas
GX0, GX1 = -1.5, 4.5; GYS = [2.85, 4.95, 7.05]
FILL = {'A0': [['chips', 'bbq'], ['chips', 'corn'], ['pretzel', 'puffs'], ['puffs', 'bbq'], ['corn', 'pretzel']], 'A1': [['jerky', 'grubs'], ['chips', 'puffs'], ['grubs', 'jerky'], ['pretzel', 'corn'], ['bbq', 'chips']], 'B0': [['peaches', 'stew'], ['soup', 'beans'], ['stew', 'soup'], ['noodles', 'peaches'], ['beans', 'noodles']], 'B1': [['cereal'], ['bread', 'tissue'], ['cereal', 'bread'], ['tissue'], ['noodles', 'soup']], 'C0': [['oil', 'washer'], ['oil'], ['batteries', 'aspirin'], ['atlas', 'batteries'], ['washer', 'oil']], 'C1': [['chips', 'corn'], ['tissue', 'cereal'], ['puffs', 'pretzel'], ['bread'], ['noodles', 'stew']]}
SH = [(.15, .42), (.52, .36), (.84, .32), (1.14, .3)]
for gi, gy in enumerate(GYS):
    k = 'ABC'[gi]; G.box(I, 'paint', (GX0, gy - .02, .1), (GX1, gy + .02, 1.5), (.68, .62, .5)); G.box(I, 'paint', (GX0, gy - .43, 0), (GX1, gy + .43, .12), (.2, .17, .14)); G.box(I, 'wood_shelf', (GX0 - .01, gy - .05, 1.5), (GX1 + .01, gy + .05, 1.535), ch=.006, skip='')
    for x in [GX0 + i * 1.2 for i in range(6)]:
        for sd in (-1, 1): G.box(I, 'paint', (x - .012, gy + (sd * .02 if sd > 0 else -.05), .1), (x + .012, gy + (.05 if sd > 0 else -.02), 1.5), (.35, .3, .24))
    for sd in (-1, 1):
        for li, (z, d) in enumerate(SH):
            y0, y1 = sorted((gy + sd * .02, gy + sd * (.02 + d))); G.box(I, 'wood_shelf', (GX0, y0, z), (GX1, y1, z + .022), skip='')
            for s in range(5):
                x = GX0 + s * 1.2; sign(I, 'tags', (x + .6, gy + sd * (.0225 + d + .004), z + .008), 1.18, .042, (0, sd, .25), crop=(0, 0, 1, 1) if s % 2 else (.08, 0, .98, 1)); sid = f'{k}{0 if sd < 0 else 1}{s}'
                fl = FILL[k + ('0' if sd < 0 else '1')][s]; ps = fl if li % 2 == 0 else fl[::-1]; row(ps, x + .015, gy + sd * (.02 + d - .012), 1, 0, 1.17, z + .022, 0, sd, d - .02, sid, H=.31)
    for ex, sd in ((GX0, -1), (GX1, 1)):  # end caps
        x0, x1 = sorted((ex + sd * .02, ex + sd * .4)); G.box(I, 'paint', (min(ex, ex + sd * .02), gy - .43, .1), (max(ex, ex + sd * .02), gy + .43, 1.5), (.6, .5, .36)); G.box(I, 'paint', (x0, gy - .42, 0), (x1, gy + .42, .12), (.2, .17, .14))
        for li, (z, d) in enumerate([(.15, .37), (.6, .33), (1.02, .3)]):
            a, b = sorted((ex + sd * .02, ex + sd * (.02 + d))); G.box(I, 'wood_shelf', (a, gy - .42, z), (b, gy + .42, z + .022), skip=''); sign(I, 'tags', (ex + sd * (.026 + d), gy, z + .01), .82, .042, (sd, 0, .2), crop=(0, 0, .7, 1))
            row([['cola', 'jitter', 'orange'], ['atlas', 'jerky', 'cereal']][0 if sd < 0 else 1][gi:gi + 1] if li else ['tea' if sd < 0 else 'washer'], ex + sd * (.02 + d - .012), gy - .4, 0, 1, .8, z + .022, sd, 0, d - .02, f'{k}e{0 if sd < 0 else 1}')
        col(min(ex, ex + sd * .4), gy - .43, max(ex, ex + sd * .4), gy + .43, 0, 1.5)
    col(GX0, gy - .43, GX1, gy + .43, 0, 1.5)

# ---------------------------------------------------------------- coolers
CX0, DW, ND = -3.6, .76, 10; CY = 9.95
G.rect(I, 'paint', 'y', CY, -1, CX0, CX0 + DW * ND, .2, 2.12, (.82, .85, .84)); G.rect(I, 'paint', 'z', .2, 1, CX0, CX0 + DW * ND, SY1, CY, (.7, .73, .72)); G.rect(I, 'paint', 'z', 2.12, -1, CX0, CX0 + DW * ND, SY1, CY, (.82, .85, .84)); G.rect(I, 'paint', 'x', CX0, 1, SY1, CY, .2, 2.12, (.82, .85, .84)); G.rect(I, 'paint', 'x', CX0 + DW * ND, -1, SY1, CY, .2, 2.12, (.82, .85, .84))
G.box(I, 'paint', (CX0, SY1 - .02, 0), (CX0 + DW * ND, SY1 + .06, .2), (.16, .15, .15)); [G.box(I, 'paint', (CX0 + .1 + i * .125, SY1 - .024, .05), (CX0 + .16 + i * .125, SY1 - .02, .15), DK) for i in range(60)]
G.box(I, 'paint', (CX0, SY1 - .05, 2.12), (CX0 + DW * ND, SY1 + .06, 2.52), (.75, .72, .64)); sign(I, 'cold', (CX0 + DW * 4, SY1 - .053, 2.32), 5.6, .34, (0, -1, 0)); sign(I, 'frozen', (CX0 + DW * 9, SY1 - .053, 2.32), 1.4, .34, (0, -1, 0))
CF = [['cola'], ['cola', 'lemon'], ['root', 'grape'], ['jitter', 'orange'], ['water'], ['tea', 'water'], ['milk', 'oj'], ['oj', 'cola'], ['icecream', 'burrito'], ['pizza', 'icebar']]
for i in range(ND):
    x = CX0 + i * DW; G.box(I, 'steel', (x - .025, SY1 - .02, .2), (x + .025, SY1 + .05, 2.12), ALU); G.box(I, 'light_cooler', (x + .015, SY1 + .06, .3), (x + .04, SY1 + .08, 2.04), skip='')
    froz = i >= 8
    for zi, z in enumerate((.26, .66, 1.02, 1.38, 1.74)):
        G.box(I, 'paint', (x + .02, SY1 + .13, z), (x + DW - .02, CY - .02, z + .012), (.7, .72, .72), skip=''); sign(I, 'tags', (x + DW / 2, SY1 + .127, z + .012), DW - .06, .034, (0, -1, 0), crop=(.15, 0, .75, 1)); row(CF[i] if zi % 2 == 0 else CF[i][::-1], x + .04, SY1 + .15, 1, 0, DW - .07, z + .012, 0, -1, .5 if not froz else .52, f'K{i}', H=.33)
    g = node(f'cooler{i}', x + .03, SY1 - .028, 1.16); d0, d1 = x + .028, x + DW - .028
    for a, b in [((d0, SY1 - .05, .21), (d0 + .05, SY1 - .022, 2.11)), ((d1 - .05, SY1 - .05, .21), (d1, SY1 - .022, 2.11)), ((d0 + .05, SY1 - .05, .21), (d1 - .05, SY1 - .022, .28)), ((d0 + .05, SY1 - .05, 2.04), (d1 - .05, SY1 - .022, 2.11))]: G.box(g, 'steel', a, b, (.5, .5, .5), skip='')
    G.box(g, 'plastic', (d1 - .045, SY1 - .095, .85), (d1 - .02, SY1 - .075, 1.45), DK, ch=.006); G.box(g, 'plastic', (d1 - .042, SY1 - .08, .87), (d1 - .023, SY1 - .045, .9), DK); G.box(g, 'plastic', (d1 - .042, SY1 - .08, 1.4), (d1 - .023, SY1 - .045, 1.43), DK); G.rect(g, 'glass_cool', 'y', SY1 - .036, -1, d0 + .05, d1 - .05, .28, 2.04, uv=(0, 0, 1, 1))
    doors.append(dict(n=f'cooler{i}', t='hinge', a=-1.25, kind='cooler', w=DW)); light('A', 'AREA', (x + DW / 2, SY1 + .1, 1.16), (.6, 1.7), 4.2, (.82, .96, 1), (math.radians(90), 0, 0)); light('A', 'AREA', (x + DW / 2, SY1 - .06, 1.2), (.6, 1.6), 2.6, (.8, .95, 1), (math.radians(-90), 0, 0))
# ice cream chest by the window
G.box(I, 'paint', (5.3, .25, .08), (7.0, .95, .82), (.86, .87, .86), ch=.03); G.box(I, 'paint', (5.34, .3, 0), (6.96, .9, .08), DK); sign(I, 'frozen', (6.15, .952, .5), 1.2, .3, (0, 1, 0)); G.rect(I, 'paint', 'z', .55, 1, 5.35, 6.95, .3, .9, (.8, .85, .88)); col(5.3, .25, 7.0, .95, 0, .85)
G.box(I, 'chrome', (5.3, .25, .82), (7.0, .29, .86), STEEL); G.box(I, 'chrome', (5.3, .91, .82), (7.0, .95, .86), STEEL); light('A', 'AREA', (6.15, .6, .8), (1.4, .4), 3, (.85, .97, 1))
for j, x in enumerate((5.32, 6.16)): g = node(f'chest{j}', x, .6, .85 + j * .012); G.rect(g, 'glass_cool', 'z', .85 + j * .012, 1, x, x + .82, .29, .91, uv=(0, 0, 1, 1)); G.box(g, 'chrome', (x, .29, .845 + j * .012), (x + .02, .91, .862 + j * .012), STEEL); G.box(g, 'chrome', (x + .8, .29, .845 + j * .012), (x + .82, .91, .862 + j * .012), STEEL); doors.append(dict(n=f'chest{j}', t='slide', dx=.8 * (1 - 2 * j), dy=0, kind='chest'))
for j in range(4): row([['icecream'], ['icebar'], ['icecream'], ['burrito']][j], 5.38, .37 + j * .15, 1, 0, 1.55, .552, 0, 1, .1, 'chest')

# ---------------------------------------------------------------- coffee / hot food along the east wall
HX = 6.82
G.box(I, 'wood_panel', (HX + .03, 1.7, .1), (SX1, 7.0, .88)); G.box(I, 'paint', (HX + .08, 1.72, 0), (SX1, 6.98, .1), DK, skip='tb'); G.box(I, 'wood_dark', (HX, 1.66, .88), (SX1, 7.04, .925), ch=.008, skip=''); col(HX, 1.66, SX1, 7.04, 0, 1.4)
for i in range(6): G.rect(I, 'paint', 'x', HX + .028, -1, 1.75 + i * .88, 1.75 + i * .88 + .82, .14, .84, (.36, .25, .16)); G.box(I, 'chrome', (HX + .012, 2.1 + i * .88, .72), (HX + .028, 2.22 + i * .88, .735), STEEL)
G.rect(I, 'tile_wall', 'x', SX1 - .006, -1, 1.66, 7.04, .925, 1.5); sign(I, 'coffeehd', (SX1 - .01, 2.75, 2.1), 1.7, .354, (-1, 0, 0)); sign(I, 'hothd', (SX1 - .01, 5.3, 2.1), 1.7, .354, (-1, 0, 0)); sign(I, 'p_coffee', (SX1 - .008, 1.15, 1.6), .45, .6, (-1, 0, 0)); sign(I, 'p_dogs', (SX1 - .008, 7.6, 1.6), .45, .6, (-1, 0, 0)); sign(I, 'p_cola', (SX1 - .008, 8.5, 1.65), .8, .6, (-1, 0, 0))
prop('coffeemaker', 7.2, 2.15, .925, face(-1, 0), 1, 'coffee0'); prop('coffeemaker', 7.2, 2.65, .925, face(-1, 0), 1, 'coffee1'); anchor('coffee', 7.05, 2.4, 1.1); light('B', 'AREA', (7.15, 2.7, 1.98), (.3, 1.6), 9, WARM)
for i, y in enumerate((3.15, 3.3)): G.lathe(I, 'paint', (7.25, y, .925), [(.045, 0), (.052, .32), (.047, .33), (0, .33)], 12, (.86, .82, .72) if i else (.7, .64, .5))
anchor('cups', 7.25, 3.22, 1.1); G.box(I, 'steel', (7.08, 3.45, .925), (7.42, 3.75, 1.06), STEEL, ch=.008); [G.box(I, 'plastic', (7.1 + i * .11, 3.48, 1.06), (7.19 + i * .11, 3.72, 1.09), c) for i, c in enumerate([(.85, .4, .5), (.9, .9, .88), (.45, .65, .85)])]
prop('microwave', 7.18, 4.25, .925, face(-1, 0), .95, 'microwave'); anchor('microwave', 7.0, 4.25, 1.05); g = node('mwlight', 6.985, 4.25, 1.06)
# roller grill
g0, g1 = 4.85, 5.55; G.box(I, 'steel', (6.95, g0, .925), (7.42, g1, 1.02), STEEL, ch=.01); [G.box(I, 'steel', (6.95, y, 1.02), (7.42, y + .025, 1.1), STEEL) for y in (g0, g1 - .025)]; G.box(I, 'plastic', (6.945, g0 + .08, .95), (6.95, g0 + .3, .995), DK)
for i in range(8): g = node(f'roller{i}', 7.0 + i * .052, (g0 + g1) / 2, 1.075); G.cyl(g, 'chrome', (7.0 + i * .052, g0 + .025, 1.075), (7.0 + i * .052, g1 - .025, 1.075), .013, n=10, col=STEEL)
G.rect(GL, 'glass_cool', 'x', 6.93, -1, g0, g1, 1.12, 1.36, uv=(0, 0, 1, 1)); [G.cyl(I, 'chrome', (6.93, y, 1.02), (6.93, y, 1.37), .006, n=6, col=STEEL) for y in (g0, g1)]; anchor('grill', 7.18, 5.2, 1.1); light('B', 'AREA', (7.18, 5.2, 1.6), (.25, .6), 5, (1, .6, .3))
G.box(I, 'steel', (7.05, 5.75, .925), (7.42, 6.15, 1.12), STEEL, ch=.01); G.box(I, 'plastic', (7.03, 6.35, .925), (7.4, 6.5, 1.2), (.75, .1, .08), ch=.01); [G.lathe(I, 'plastic', (7.2, y, .925), [(.0, 0), (.033, 0), (.035, .13), (.02, .16), (.008, .21), (0, .21)], 10, c) for y, c in ((6.65, (.7, .08, .05)), (6.75, (.85, .65, .08)))]
prop('newsbox', 7.15, 1.25, 0, face(-1, 0), .01, 'hide') if 0 else None
# papers rack by the door
G.box(I, 'wood_shelf', (3.35, .12, 0), (4.35, .42, .35)); [prop('papers', 3.62 + i * .5, .28, .35, math.pi / 2, .42) for i in range(2)]; col(3.35, .1, 4.35, .44, 0, .5)
sign(I, 'p_jitter', (-.6, .008, 1.6), .5, .66, (0, 1, 0)); sign(I, 'p_hours', (.05, .008, 1.55), .3, .3, (0, 1, 0)); sign(I, 'restroom', (6.47, SY1 - .008, 2.6), .66, .2, (0, -1, 0)); sign(I, 'oldad', (4.78, SY1 - .02, 1.6), .8, .6, (0, -1, 0)); G.box(I, 'wood_dark', (4.35, SY1 - .018, 1.27), (5.21, SY1, 1.93)); sign(I, 'exit', (1.6, .012, 2.68), .34, .17, (0, 1, 0))
prop('extinguisher', -6.0, 8.95, 0, face(0, -1)); prop('can', -.75, .5, 0, 0, .8, solid=(.5, .5, .7)); prop('wetsign', 5.0, 8.6, 0, .4, 1, 'wetsign'); anchor('wetsign', 5, 8.6)
prop('cam', -7.25, .3, 2.72, face(1, .8), 1); prop('cam', 7.2, 8.9, 2.72, face(-1, -.8), 1); prop('cam', 1.6, .25, 2.75, face(0, 1), 1)
anchor('door_front', 1.6, 0); anchor('browse_door', 1.6, 1.2)
G.box(I, 'rubber', (.5, .1, 0), (2.7, 1.5, .012), (.14, .12, .11))

# ---------------------------------------------------------------- storage
for i, (x, y, r) in enumerate([(-5.0, 14.7, face(0, -1)), (-3.9, 14.7, face(0, -1)), (-2.8, 14.7, face(0, -1)), (-1.7, 14.7, face(0, -1))]): prop('rack', x, y, 0, r, 1); col(x - .53, 14.45, x + .53, 15, 0, 2)
g = node('hiddenshelf', -7.46, 13.1, 0); hx = -7.24; pivots[g] = (-7.46, 13.1, 0)
for x0, y0 in ((-7.45, 11.95), (-7.45, 13.06), (-7.02, 11.95), (-7.02, 13.06)): G.box(g, 'steel', (x0, y0, 0), (x0 + .035, y0 + .035, 2.12), (.2, .2, .21))
for z in (.12, .62, 1.12, 1.6, 2.06): G.box(g, 'wood_shelf', (-7.45, 11.95, z), (-6.99, 13.09, z + .025), (.75, .7, .62), skip='')
G.rect(g, 'wood_old', 'x', -7.455, 1, 11.95, 13.09, 0, 2.12); G.rect(g, 'wood_old', 'x', -7.47, -1, 11.95, 13.09, 0, 2.12)
for z, y, c, h in [(.145, 12.2, (.6, .45, .28), .3), (.145, 12.7, (.55, .42, .28), .34), (.645, 12.35, (.62, .48, .3), .26), (1.145, 12.15, (.5, .4, .26), .3), (1.145, 12.75, (.62, .47, .3), .22), (1.625, 12.5, (.58, .44, .27), .3)]: G.box(g, 'plastic', (-7.42, y - .19, z), (-7.04, y + .19, z + h), c, ch=.004)
doors.append(dict(n='hiddenshelf', t='hinge', a=1.35, kind='hidden', w=1.15, lock='shelf', box=[-7.5, 11.93, -6.98, 13.1, 0, 2.1])); anchor('hidden', -8.6, 12.5, 0)
for x, y, r, z, s in [(-3.2, 10.7, .1, 0, 1.15), (-3.2, 10.7, .3, .39, 1), (-2.6, 10.65, -.1, 0, 1.2), (-1.55, 13.4, 1.5, 0, 1.1), (-1.6, 13.9, 1.4, 0, 1), (-1.55, 13.45, 1.7, .37, 1), (-5.0, 14.7, .1, 1.3, .9), (-4.0, 14.7, -.1, .9, .9), (-2.7, 14.7, .05, 1.3, .95), (-1.7, 14.7, -.1, .9, .9), (-3.8, 14.72, 0, 1.7, .8), (-5.1, 14.7, 0, .13, .9), (-2.9, 14.7, .1, .13, .9), (-1.75, 14.7, 0, 1.72, .85)]: prop('box', x, y, z, r, s)
col(-3.6, 10.3, -2.3, 11.0, 0, .75); col(-1.85, 13.1, -1.1, 14.2, 0, .7); prop('crate', -4.0, 9.9, 0, .1); prop('crate', -4.0, 9.92, .28, -.05); prop('crate2', -4.05, 10.0, .56, .1); prop('propane', -7.2, 14.6, 0, .4); prop('mop', -4.55, 10.05, 0, 0, 1, 'mop'); prop('broom', -4.9, 9.75, 0, math.pi, 1); anchor('mop', -4.55, 9.95, .7); prop('fusebox', -1.3, 12.1, 1.5, face(-1, 0), 1, 'fusebox'); anchor('fusebox', -1.35, 12.1, 1.5)
G.lathe(I, 'plastic', (-4.35, 9.78, 0), [(0, .02), (.13, .02), (.16, .3), (.155, .3), (.13, .06), (0, .06)], 14, (.75, .6, .1)); prop('cam', -1.3, 14.6, 2.45, face(-1, -.7), 1); prop('trashbag', -6.9, 14.0, 0, .3, .01, 'hide') if 0 else None
for i, x in enumerate((-5.2, -4.4, -3.6, -2.8)): anchor(f'stock{i}', x, 11.9 + (i % 2) * .75, 0, i * .4)
sign(I, 'pushbar', (-6.5, 14.985, 2.28), .8, .2, (0, -1, 0)); sign(I, 'exit', (-6.5, 14.984, 2.5), .34, .17, (0, -1, 0)); sign(I, 'white', (-5.72, 14.99, 1.55), .22, .3, (0, -1, 0)); anchor('notice', -5.72, 14.95, 1.55)
# ---------------------------------------------------------------- office
prop('desk', .5, 14.45, 0, face(0, 1), 1, 'desk'); col(-.35, 14.0, 1.4, 14.95, 0, .75); prop('chair', .55, 13.45, 0, face(0, 1) + .3, 1, solid=(.4, .4, .9)); prop('lamp', 1.2, 14.6, .67, 2.6, .8, 'lamp')
g = node('monitor', .45, 14.55, .67); prop('crt', .45, 14.55, .67, face(0, -1), 1.5, 'monitor'); anchor('monitor', .45, 14.3, .95); prop('crt', -.2, 14.6, .67, face(.35, -1), .85); G.box(I, 'plastic', (-.4, 14.25, .67), (-.02, 14.42, .7), (.7, .66, .55), ch=.005); G.box(I, 'plastic', (.25, 14.55, .0), (.45, 14.95, .42), (.68, .64, .54), ch=.008); prop('ledger', .95, 14.35, .67, .2, .01, 'hide') if 0 else None
for i in range(3):
    x = 1.72; y = 12.0 + i * .5
    G.box(I, 'paint', (1.7, y, 0), (2.3, y + .47, 1.32), (.42, .43, .38), ch=.006); [G.rect(I, 'paint', 'x', 1.697, -1, y + .02, y + .45, .05 + j * .32, .34 + j * .32, (.48, .49, .44)) or G.box(I, 'chrome', (1.682, y + .17, .2 + j * .32), (1.698, y + .3, .22 + j * .32), STEEL) for j in range(4)]
col(1.69, 12.0, 2.3, 13.5, 0, 1.4); prop('box', 2.0, 12.3, 1.32, .2, .8); prop('papers', 2.0, 13.1, 1.32, .4, .45); sign(I, 'p_hiring', (-.985, 13.0, 1.6), .42, .28, (1, 0, 0)); sign(I, 'calendar', (-.985, 13.6, 1.6), .36, .48, (1, 0, 0)); sign(I, 'p_fair', (1.4, 11.612, 1.62) if 0 else (2.0, 11.608, 1.7), .3, .4, (0, 1, 0))
g = node('photo57', -.98, 12.3, 1.62); G.box(g, 'wood_dark', (-.99, 12.08, 1.45), (-.965, 12.52, 1.79)); G.rect(g, 'photo57', 'x', -.964, 1, 12.11, 12.49, 1.48, 1.76, uv=(0, 0, 1, 1)); anchor('photo57', -.96, 12.3, 1.62)
g = node('deskdrawer', 1.12, 13.99, .5); G.box(g, 'paint', (.96, 14.0, .4), (1.3, 14.45, .55), (.42, .44, .45), skip='t'); G.box(g, 'chrome', (1.08, 13.985, .47), (1.18, 14.0, .485), STEEL); doors.append(dict(n='deskdrawer', t='slide', dx=0, dy=-.32, kind='drawer', lock='desk')); anchor('deskdrawer', 1.12, 14.0, .5)
G.box(I, 'metal_rust', (-.95, 11.75, 0), (-.45, 12.0, .55), (.3, .33, .3), ch=.01); G.lathe(I, 'chrome', (-.7, 12.02, .3), [(0, 0)], 3) if 0 else None
# ---------------------------------------------------------------- break room
prop('locker', 5.05, 13.6, 0, face(-1, 0), 1, 'lockers'); col(4.62, 12.86, 5.4, 14.35, 0, 1.9); anchor('locker', 4.7, 13.15, 1.2); prop('tv', 2.72, 14.5, .78, face(1, -.6), 1, 'tv'); anchor('tv', 2.85, 14.4, 1.0); G.box(I, 'wood_dark', (2.42, 14.15, 0), (3.05, 14.95, .78), ch=.006); col(2.4, 14.1, 3.05, 15, 0, 1.2)
prop('sofa', 2.85, 13.0, 0, face(1, 0), .92); col(2.4, 12.1, 3.2, 13.9, 0, .8); G.cyl(I, 'wood_shelf', (4.0, 13.0, .7), (4.0, 13.0, .735), .42, n=20, caps='01'); G.cyl(I, 'steel', (4.0, 13.0, 0), (4.0, 13.0, .7), .035, n=10, col=STEEL); G.cyl(I, 'steel', (4, 13, 0), (4, 13, .02), .25, n=16, col=STEEL, caps='1'); col(3.65, 12.65, 4.35, 13.35, 0, .75)
prop('punchclock', 4.45, 11.72, 1.25, face(0, 1), 1.05, 'punch'); anchor('punch', 4.45, 11.85, 1.4); G.box(I, 'wood_dark', (4.7, 11.605, 1.1), (5.1, 11.65, 1.75)); [G.box(I, 'plastic', (4.73 + (i % 3) * .12, 11.65, 1.15 + (i // 3) * .19), (4.83 + (i % 3) * .12, 11.655, 1.29 + (i // 3) * .19), (.85, .8, .62)) for i in range(9)]
G.box(I, 'paint', (3.3, 14.5, 0), (4.6, 14.98, .86), (.5, .4, .28), skip='b'); G.box(I, 'wood_dark', (3.27, 14.45, .86), (4.63, 14.99, .9), ch=.006); prop('microwave', 4.2, 14.72, .9, 0, .8); col(3.27, 14.45, 4.63, 15, 0, .9); sign(I, 'p_shoes', (4.55, 14.985, 1.75) if 0 else (5.0, 14.985, 1.9), .36, .24, (0, -1, 0)); sign(I, 'nosmoke', (3.0, 14.985, 1.8), .2, .2, (0, -1, 0))
G.box(I, 'wood_shelf', (3.55, 14.7, .9), (3.85, 14.9, .97)) ; g = node('lostbox', 3.7, 14.75, .9); G.box(g, 'plastic', (3.5, 14.6, .9), (3.9, 14.88, 1.1), (.56, .42, .27), skip='t'); anchor('lostbox', 3.7, 14.72, 1.05)
# ---------------------------------------------------------------- bathroom
prop('toilet', 6.95, 14.6, 0, face(0, -1), 1); col(6.7, 14.2, 7.2, 15, 0, .8); prop('sink', 7.13, 12.75, .82, face(-1, 0), 1, 'sink'); col(6.9, 12.5, 7.4, 13.0, 0, .95); anchor('sink', 7.0, 12.75, 1.0); G.box(I, 'steel', (7.375, 12.4, 1.15), (7.39, 13.1, 1.85), STEEL); g = node('mirror', 7.373, 12.75, 1.5); G.rect(g, 'mirror', 'x', 7.373, -1, 12.42, 13.08, 1.17, 1.83, uv=(0, 0, 1, 1)); sign(I, 'washhands', (7.385, 13.4, 1.6), .22, .22, (-1, 0, 0)); prop('can', 7.05, 12.1, 0, 1, .55); G.cyl(I, 'steel', (6.98, 14.3 if 0 else 14.93, .9), (6.98, 14.93, 1.0), .02, n=8)
G.cyl(I, 'paint', (6.55, 14.93, .62), (6.67, 14.93, .62), .055, n=14, col=W, caps='01')
# ---------------------------------------------------------------- hidden room contents
G.box(I, 'wood_old', (-10.6, 12.0, .72), (-9.9, 13.3, .77)); [G.box(I, 'wood_old', (x, y, 0), (x + .07, y + .07, .72)) for x in (-10.58, -9.99) for y in (12.02, 13.2)]; col(-10.65, 11.95, -9.85, 13.35, 0, .8); prop('ledger', -10.22, 12.65, .77, face(1, 0), .9, 'ledger'); anchor('ledger', -10.2, 12.65, .82); prop('chair', -9.4, 12.6, 0, face(-1, .1), 1, solid=(.4, .4, .9))
for i, (n, y, z) in enumerate([('f_lucy', 11.5, 1.6), ('f_boy', 11.85, 1.35), ('f_emily', 12.2, 1.62), ('f_boone', 12.55, 1.5), ('f_boy', 12.9, 1.7), ('f_lucy', 13.2, 1.3), ('f_emily', 13.5, 1.65), ('f_boone', 13.85, 1.4)]): sign(I, n, (-10.893, y, z), .22, .293, (1, 0, 0), up=(0, R.uniform(-.12, .12), 1), col=(.85, .8, .68))
for i in range(9): sign(I, ['f_boy', 'f_lucy', 'f_emily', 'f_boone'][i % 4], (-10.6 + i * .32, 14.49, 1.2 + (i * 37 % 5) * .13), .2, .27, (0, -1, 0), up=(R.uniform(-.15, .15), 0, 1), col=(.7, .64, .5))
prop('box', -8.2, 11.1, 0, .3, 1.1); prop('box', -8.75, 11.05, 0, -.2, 1); prop('tyre', -10.6, 14.2, .1, .6); G.box(I, 'wood_old', (-8.6, 13.6, .0), (-7.8, 14.4, .02)); g = node('tags', -10.85, 11.1, 1.5); [G.box(g, 'plastic', (-10.89, 10.95 + i * .13, 1.5 - (i % 2) * .05), (-10.875, 11.04 + i * .13, 1.53 - (i % 2) * .05), (.7, .66, .58)) for i in range(4)]
G.box(I, 'metal_rust', (-9.0, 13.95, 0), (-8.0, 14.45, .4), (.35, .35, .33)); prop('sofa', -8.3, 14.1, 0, 0, .01, 'hide') if 0 else None

# ---------------------------------------------------------------- doors
def hdoor(n, ax, pos, h, hinge, ang, m='paint', c=(.42, .3, .2), kind='door', lock=None, win=False, sgn=None, t=.045, rooms_=None):
    a0, a1, z0, z1 = h; a0 += .01; a1 -= .01; z1 -= .012; piv = a0 if hinge == 0 else a1; P = lambda a, d, z: (a, pos + d, z) if ax == 'y' else (pos + d, a, z)
    g = node(n, *P(piv, 0, 0)); B = lambda lo, hi, m2, c2, **k: G.box(g, m2, tuple(min(u, v) for u, v in zip(P(*lo), P(*hi))), tuple(max(u, v) for u, v in zip(P(*lo), P(*hi))), c2, skip='', **k)
    if win:
        w0, w1, wz0, wz1 = a0 + .18, a1 - .18, 1.25, 1.8
        for lo, hi in [((a0, -t / 2, .008), (a1, t / 2, wz0)), ((a0, -t / 2, wz1), (a1, t / 2, z1)), ((a0, -t / 2, wz0), (w0, t / 2, wz1)), ((w1, -t / 2, wz0), (a1, t / 2, wz1))]: B(lo, hi, m, c)
        p0, p1 = P(w0, 0, wz0), P(w1, 0, wz1); G.rect(g, 'glass_cool', ax, pos, 1, w0, w1, wz0, wz1, uv=(0, 0, 1, 1))
    else: B((a0, -t / 2, .008), (a1, t / 2, z1), m, c)
    k = a1 - .07 if hinge == 0 else a0 + .07
    for d in (-1, 1): c0 = Vector(P(k, d * t / 2, 1.0)); c1 = Vector(P(k, d * (t / 2 + .045), 1.0)); G.cyl(g, 'chrome', c0, c1, .012, n=8, col=STEEL); G.lathe(g, 'chrome', c1 - Vector((0, 0, .028)), [(0, 0), (.02, .006), (.028, .028), (.02, .05), (0, .056)], 10, STEEL); B((k - .025, d * t / 2, .9), (k + .025, d * (t / 2 + .004), 1.1), 'chrome', STEEL)
    if sgn:
        nm, w, hh, z, d = sgn; c = P((a0 + a1) / 2, d * (t / 2 + .003), z); sign(g, nm, c, w, hh, P(0, d, 0) if ax == 'y' else (d, 0, 0)) if ax == 'x' else sign(g, nm, c, w, hh, (0, d, 0))
    doors.append(dict(n=n, t='hinge', a=ang, kind=kind, lock=lock, w=a1 - a0, box=[min(P(a0, -.04, 0)[0], P(a1, .04, 0)[0]), min(P(a0, -.04, 0)[1], P(a1, .04, 0)[1]), max(P(a0, -.04, 0)[0], P(a1, .04, 0)[0]), max(P(a0, -.04, 0)[1], P(a1, .04, 0)[1]), 0, 2.05], ax=ax, pos=pos))
    fc = (.5, .44, .34)
    for d in (-1, 1):  # casing
        e = d * .052 if ax != 'y' or pos != 9.25 else d * .052
        for lo, hi in [((h[0] - .06, min(d * .05, d * .065), 0), (h[0], max(d * .05, d * .065), h[3] + .06)), ((h[1], min(d * .05, d * .065), 0), (h[1] + .06, max(d * .05, d * .065), h[3] + .06)), ((h[0] - .06, min(d * .05, d * .065), h[3]), (h[1] + .06, max(d * .05, d * .065), h[3] + .06))]:
            p, q = P(*lo), P(*hi); G.box(I, 'paint', tuple(min(u, v) for u, v in zip(p, q)), tuple(max(u, v) for u, v in zip(p, q)), fc)
hdoor('door_emp', 'y', SY1 + .05, DE, 0, 1.6, c=(.46, .42, .34), sgn=('employees', .4, .2, 1.55, -1), win=False); hdoor('door_back', 'y', 15.1, DR, 0, 1.75, m='metal_rust', c=(.55, .57, .55), kind='steel', lock='back', t=.06)
hdoor('door_storage', 'x', -1.05, DS, 0, -1.6, c=(.5, .44, .34)); hdoor('door_office', 'y', 11.55, DO, 1, -1.6, c=(.4, .28, .18), win=True); hdoor('door_break', 'y', 11.55, DB, 0, 1.6, c=(.4, .28, .18)); hdoor('door_hall', 'x', 5.45, DH, 0, 1.6, c=(.46, .42, .34), sgn=('employees', .4, .2, 1.55, 1)); hdoor('door_bath', 'y', 11.75, DT, 0, 1.6, c=(.3, .38, .44), kind='bath', sgn=('restroom', .42, .14, 1.55, -1))
# automatic entrance
for i, (x0, dx) in enumerate(((.36, -1.12), (1.6, 1.12))):
    g = node(f'slide{i}', x0, -.07, 0); x1 = x0 + 1.24
    for a, b in [((x0, -.09, .01), (x0 + .06, -.05, 2.3)), ((x1 - .06, -.09, .01), (x1, -.05, 2.3)), ((x0 + .06, -.09, .01), (x1 - .06, -.05, .14)), ((x0 + .06, -.09, 2.2), (x1 - .06, -.05, 2.3)), ((x0 + .06, -.09, 1.0), (x1 - .06, -.05, 1.05))]: G.box(g, 'steel', a, b, ALU, skip='')
    G.rect(g, 'glass_win', 'y', -.07, -1, x0 + .06, x1 - .06, .14, 1.0, uv=(x0, .14, x1, 1.0)); G.rect(g, 'glass_win', 'y', -.07, -1, x0 + .06, x1 - .06, 1.05, 2.2, uv=(x0, 1.05, x1, 2.2)); sign(g, 'red', (x0 + .62, -.093, 1.32), 1.1, .035, (0, -1, 0)); sign(g, 'red', (x0 + .62, -.047, 1.32), 1.1, .035, (0, 1, 0)); doors.append(dict(n=f'slide{i}', t='slide', dx=dx, dy=0, kind='auto', box=[x0, -.12, x1, -.02, 0, 2.3]))
sign(D + 'slide1', 'p_hours', (2.5, -.092, 1.7), .22, .22, (0, -1, 0)); G.box(I, 'steel', (.3, -.16, 2.3), (2.9, .06, 2.5), (.4, .4, .4), skip='')

# ---------------------------------------------------------------- facade and exterior shell
F0 = -.2; RT = 3.75; PT = 4.35
G.wall(E_, 'brick', 'y', F0, -1, -7.7, 7.7, -.14, .78, [(.3, 2.9, -.2, 2.5)]); G.wall(E_, 'siding_white', 'y', F0, -1, -7.7, 7.7, .78, 2.75, FW)
for h in FW:
    if h[2] > 0:
        G.reveal(I, 'paint', 'y', F0, 0, h, (.42, .4, .36)); G.rect(GL, 'glass_win', 'y', -.1, -1, h[0], h[1], h[2], h[3], uv=(h[0], h[2], h[1], h[3])); m = (h[0] + h[1]) / 2
        for a, b in [((h[0], -.13, h[2]), (h[0] + .05, -.07, h[3])), ((h[1] - .05, -.13, h[2]), (h[1], -.07, h[3])), ((h[0], -.13, h[2]), (h[1], -.07, h[2] + .05)), ((h[0], -.13, h[3] - .05), (h[1], -.07, h[3])), ((m - .025, -.13, h[2]), (m + .025, -.07, h[3]))]: G.box(E_, 'steel', a, b, ALU, skip='')
        G.box(E_, 'sidewalk', (h[0] - .06, F0 - .06, h[2] - .07), (h[1] + .06, F0 + .02, h[2]), (.9, .88, .84), skip='')
G.reveal(E_, 'steel', 'y', F0, 0, (.3, 2.9, 0, 2.5), (.5, .5, .5))
# side and rear walls
def ext(ax, pos, f, a0, a1, holes=(), z0=-.3): G.wall(E_, 'brick', ax, pos, f, a0, a1, z0, .62, holes); G.wall(E_, 'siding_white', ax, pos, f, a0, a1, .62, RT, holes); G.rect(E_, 'siding_red', ax, pos + f * .01, f, a0, a1, RT - .55, RT, W)
ext('x', 7.7, 1, -.2, 15.2); ext('x', -7.7, -1, -.2, 10.4); ext('x', -7.7, -1, 14.8, 15.2); RH = [(-.6, .5, 1.45, 2.2), (3.3, 4.5, 1.2, 2.2), (6.2, 6.8, 1.9, 2.35), DR]; ext('y', 15.2, 1, -7.7, 7.7, RH)
for h in RH[:3]: G.rect(GL, 'glass_win', 'y', 15.1, 1, h[0], h[1], h[2], h[3], uv=(h[0], h[2], h[1], h[3])); [G.cyl(E_, 'rust', (h[0] + (i + .5) * (h[1] - h[0]) / 6, 15.24, h[2]), (h[0] + (i + .5) * (h[1] - h[0]) / 6, 15.24, h[3]), .01, n=5) for i in range(6)]; G.box(E_, 'sidewalk', (h[0] - .05, 15.18, h[2] - .06), (h[1] + .05, 15.27, h[2]), skip='')
G.box(E_, 'steel', (-7.06, 15.19, 0), (-7.0, 15.22, 2.14), (.5, .5, .5)); G.box(E_, 'steel', (-6.0, 15.19, 0), (-5.94, 15.22, 2.14), (.5, .5, .5)); G.box(E_, 'concrete', (-7.3, 15.2, -.3), (-5.6, 16.3, 0)); G.box(E_, 'steel', (-7.06, 15.19, 2.08), (-5.94, 15.22, 2.14), (.5, .5, .5))
# annex (bricked-up service bay)
G.wall(E_, 'brick', 'y', 10.4, -1, -11.2, -7.7, -.3, 2.9, col=(.8, .76, .72)); G.wall(E_, 'brick', 'x', -11.2, -1, 10.4, 14.8, -.3, 2.9, col=(.8, .76, .72)); G.wall(E_, 'brick', 'y', 14.8, 1, -11.2, -7.7, -.3, 2.9, col=(.8, .76, .72)); G.rect(E_, 'roof', 'z', 2.9, 1, -11.3, -7.6, 10.3, 14.9); G.box(E_, 'rust', (-11.32, 10.28, 2.82), (-7.7, 10.4, 2.96)); G.box(E_, 'rust', (-11.32, 10.28, 2.82), (-11.2, 14.92, 2.96)); col(-11.2, 10.4, -7.7, 14.8)
for i in range(7): G.box(E_, 'wood_old', (-10.5 + i * .33, 10.36, .0 + (i % 3) * .03), (-10.2 + i * .33, 10.4, 2.2 - (i % 2) * .07), (.7, .66, .6))
[G.box(E_, 'wood_old', (-10.6, 10.33, z), (-8.1, 10.36, z + .16), (.6, .56, .5)) for z in (.5, 1.6)]
# roof, parapet, fascia
G.rect(E_, 'roof', 'z', RT, 1, -7.7, 7.7, -.2, 15.2)
for ax, p, f, a0, a1 in [('y', -.35, -1, -7.85, 7.85), ('x', 7.85, 1, -.35, 2.5), ('x', -7.85, -1, -.35, 2.5)]: G.wall(E_, 'siding_clean', ax, p, f, a0, a1, 2.75, PT); G.rect(E_, 'siding_red', ax, p + f * .012, f, a0, a1, 2.75, 3.12); G.rect(E_, 'siding_red', ax, p + f * .012, f, a0, a1, PT - .16, PT)
G.wall(E_, 'siding_clean', 'y', -.1, 1, -7.85, 7.85, RT, PT, col=(.6, .6, .6)); G.rect(E_, 'steel', 'z', PT, 1, -7.85, 7.85, -.35, -.1, (.5, .5, .5)); G.rect(E_, 'siding_clean', 'z', 2.75, -1, -7.85, 7.85, -.35, -.2, col=(.7, .7, .68))
for sx in (-1, 1): G.wall(E_, 'siding_clean', 'x', sx * 7.6, -sx, -.35, 2.5, RT, PT, col=(.6, .6, .6)); G.rect(E_, 'steel', 'z', PT, 1, min(sx * 7.6, sx * 7.85), max(sx * 7.6, sx * 7.85), -.35, 2.5, (.5, .5, .5)); G.wall(E_, 'siding_clean', 'y', 2.5, 1, min(sx * 7.6, sx * 7.85), max(sx * 7.6, sx * 7.85), 2.75, PT)
sign(E_, 'fascia', (0, -.375, 3.65), 8.2, 1.02, (0, -1, 0)); G.box(E_, 'paint', (-4.16, -.37, 3.1), (4.16, -.34, 4.2), (.3, .06, .05))
# awning over the walk with soffit lights
G.box(E_, 'siding_red', (-7.85, -1.75, 2.75), (7.85, -.35, 2.95), skip='bk'); G.rect(E_, 'siding_clean', 'z', 2.75, -1, -7.85, 7.85, -1.75, -.35)
for x in (-6, -2.2, 1.6, 5.4): G.box(E_, 'paint', (x - .4, -1.2, 2.71), (x + .4, -.9, 2.75), (.8, .8, .76), skip='t'); G.rect(E_, 'light_soffit', 'z', 2.708, -1, x - .37, x + .37, -1.17, -.93, uv=(0, 0, 1, 1)); light('B', 'AREA', (x, -1.05, 2.69), (.7, .25), 16, (1, .9, .7))
for x in (-7.7, 7.7): G.cyl(E_, 'steel', (x, -1.6, -.1), (x, -1.6, 2.75), .045, col=(.5, .5, .5)); col(x - .06, -1.66, x + .06, -1.54)
# gutters and downspouts, dripping
for x, y0 in ((7.76, 2.6), (-7.76, 2.6)): G.box(E_, 'metal_rust', (min(x, x * 1.018), y0, RT - .08), (max(x, x * 1.018), 15.3 if x > 0 else 10.35, RT + .04), (.55, .52, .48), skip=''); G.cyl(E_, 'metal_rust', (x * 1.009, y0 + .15, -.05), (x * 1.009, y0 + .15, RT - .06), .045, n=8, col=(.55, .52, .48))
G.box(E_, 'metal_rust', (-7.8, 15.2, RT - .08), (7.8, 15.34, RT + .04), (.55, .52, .48), skip=''); [G.cyl(E_, 'metal_rust', (x, 15.27, -.05), (x, 15.27, RT - .06), .045, n=8, col=(.55, .52, .48)) for x in (-7.5, 7.5)]
prop('aircon', 4, 8, RT, .3, 1.3); prop('aircon', -3.5, 10, RT, math.pi, 1.3); G.cyl(E_, 'metal_rust', (0, 12, RT), (0, 12, RT + .9), .12, col=(.5, .5, .5)); G.lathe(E_, 'metal_rust', (0, 12, RT + .9), [(.2, 0), (.2, .12), (0, .25)], 10)
# things out front
prop('icebox', 5.9, -.72, 0, 0, 1); col(5.15, -1.25, 6.65, -.2, 0, 2); prop('newsbox', 4.1, -.52, 0, 0); prop('newsbox', 3.62, -.5, 0, .06); col(3.35, -.78, 4.4, -.25, 0, 1.1)
G.box(E_, 'metal_rust', (-6.75, -.95, 0), (-5.75, -.25, 1.85), (.4, .12, .1), ch=.02); sign(E_, 'cigvend', (-6.25, -.955, .98), .92, 1.5, (0, -1, 0)); col(-6.75, -.95, -5.75, -.2, 0, 1.85); anchor('cigvend', -6.25, -1.0, 1.1); prop('can', 3.15, -1.15, 0, .5, .95, solid=(.55, .5, .8)); prop('can', -1.0, -1.05, 0, 2, .95, solid=(.55, .5, .8)); sign(E_, 'p_ice', (6.15, -.212, 2.62), .01, .01, (0, -1, 0))
sign(E_, 'p_coffee', (-1.0, -.206, 1.75), .5, .66, (0, -1, 0)); sign(E_, 'p_lotto', (-.35, -.206, 1.72), .5, .66, (0, -1, 0)); sign(E_, 'p_hiring', (-.7, -.207, 1.2), .36, .24, (0, -1, 0)); sign(E_, 'p_phone', (3.08, -.206, 1.5), .3, .2, (0, -1, 0)); sign(E_, 'oldad', (-7.712, 2.2, 1.9), 1.6, 1.2, (-1, 0, 0), col=(.7, .66, .6))
sign(E_, 'employees', (-6.5, 15.212, 2.4), .4, .2, (0, 1, 0)); sign(E_, 'safety', (3.75 if 0 else 1.75, 15.212, 1.5), .22, .28, (0, 1, 0)); prop('ubox2', 1.75, 15.5, -.14, face(0, 1), 1, solid=(1.1, .5, 1.3)); prop('ubox', .75, 15.48, -.14, face(0, 1), 1, solid=(.55, .5, 1.1)); prop('generator', 5.4, 16.1, -.1, face(0, 1), 1.1, 'generator'); col(4.85, 15.7, 5.95, 16.5, 0, .8); anchor('generator', 5.4, 16.6, .5); prop('trashbag', -4.9, 15.65, -.1, .4); prop('crate', -4.3, 15.6, -.1, .2)
G.box(E_, 'paint', (-6.62, 15.2, 2.55), (-6.38, 15.42, 2.68), (.25, .25, .24)); G.lathe(E_, 'light_rear', (-6.5, 15.36, 2.44), [(0, 0), (.05, .02), (.065, .06), (.05, .11)], 10); light('B', 'POINT', (-6.5, 15.5, 2.4), .08, 40, (1, .72, .38)); anchor('rear', -6.5, 16.2)
prop('cam', -5.2, 15.35, 2.9, face(-.8, .8), 1); prop('cam', 7.4, -.6, 2.6, face(-.6, -1), 1); prop('cam', -7.4, -.6, 2.6, face(.8, -1), 1); prop('tyre', 7.95, 6.5, .2, face(1, .1)); prop('tyre', 8.05, 7.2, .2, face(1, -.2)); prop('propane', 8.1, 4.0, -.12, 1); prop('propane', 8.1, 4.4, -.12, 2)

# ---------------------------------------------------------------- sidewalk, lot, canopy, pumps
LZ = -.12
G.box(E_, 'sidewalk', (-7.9, -1.9, -.3), (7.9, -.2, 0), ch=.02); [G.box(E_, 'rubber', (x - .008, -1.9, .0), (x + .008, -.2, .0015), (.2, .2, .2)) for x in (-5, -2.5, 0, 2.5, 5)]
for x0 in range(-24, 24, 6):
    for y0, y1 in ((-24.5, -18), (-18, -12), (-12, -6), (-6, 0)): G.rect(E_, 'asphalt', 'z', LZ, 1, x0, x0 + 6, y0, y1)
for x0, x1 in ((-21, -9), (9, 21)): G.rect(E_, 'asphalt', 'z', LZ, 1, x0, x1, -28.4, -24.5)
ISL = [-10.6, -15.0]; PX = [-3.6, 3.6]
for iy in ISL:
    G.box(E_, 'concrete', (-5.6, iy - .6, -.3), (5.6, iy + .6, .03), ch=.03); col(-5.6, iy - .02, -5.59, iy + .02)
    for x in (-5.2, 5.2): G.box(E_, 'steel', (x - .11, iy - .11, 0), (x + .11, iy + .11, 4.5), (.62, .6, .55)); G.box(E_, 'siding_red', (x - .13, iy - .13, .03), (x + .13, iy + .13, 1.1)); col(x - .13, iy - .13, x + .13, iy + .13); G.cyl(E_, 'paint', (x * 1.12, iy, 0), (x * 1.12, iy, .95), .07, col=(.75, .6, .1), caps='1'); col(x * 1.12 - .07, iy - .07, x * 1.12 + .07, iy + .07)
    prop('can', 0.45, iy, .03, 1.2, .85, solid=(.5, .5, .8)); G.box(E_, 'plastic', (-.5, iy - .14, .03), (-.2, iy + .14, .75), (.15, .3, .55), ch=.02); G.cyl(E_, 'chrome', (-.4, iy + .02, .7), (-.42, iy + .04, 1.15), .008, n=6, col=STEEL); G.box(E_, 'rubber', (-.5, iy - .0, 1.14), (-.34, iy + .03, 1.18), DK); sign(E_, 'nosmoke', (-.35, iy - .142, .5), .2, .2, (0, -1, 0)); sign(E_, 'nosmoke', (-.35, iy + .142, .5), .2, .2, (0, 1, 0)); col(-.5, iy - .15, -.2, iy + .15, 0, 1.2)
CA = (-8.2, -18.2, 8.2, -7.4)
G.wall(E_, 'siding_clean', 'y', CA[1], -1, CA[0], CA[2], 4.5, 5.3); G.wall(E_, 'siding_clean', 'y', CA[3], 1, CA[0], CA[2], 4.5, 5.3); G.wall(E_, 'siding_clean', 'x', CA[0], -1, CA[1], CA[3], 4.5, 5.3); G.wall(E_, 'siding_clean', 'x', CA[2], 1, CA[1], CA[3], 4.5, 5.3); G.rect(E_, 'siding_clean', 'z', 4.5, -1, CA[0], CA[2], CA[1], CA[3], col=(.85, .85, .8)); G.rect(E_, 'roof', 'z', 5.3, 1, CA[0], CA[2], CA[1], CA[3])
for ax, p, f, a0, a1 in [('y', CA[1], -1, CA[0], CA[2]), ('y', CA[3], 1, CA[0], CA[2]), ('x', CA[0], -1, CA[1], CA[3]), ('x', CA[2], 1, CA[1], CA[3])]: G.rect(E_, 'siding_red', ax, p + f * .01, f, a0, a1, 4.72, 5.08)
for x in (-5.4, 0, 5.4):
    for y in (-10.6, -15): G.box(E_, 'paint', (x - .34, y - .34, 4.44), (x + .34, y + .34, 4.5), (.7, .7, .66), skip='t'); G.rect(E_, 'light_canopy', 'z', 4.435, -1, x - .3, x + .3, y - .3, y + .3, uv=(0, 0, 1, 1)); light('B', 'AREA', (x, y, 4.41), (.55, .55), 120, (.86, 1, .82))
def pump(i, x, y):
    P = 'paint'; body = (.72, .68, .58); G.box(E_, P, (x - .46, y - .27, .03), (x + .46, y + .27, .62), body, ch=.015); G.box(E_, P, (x - .46, y - .27, .62), (x + .46, y + .27, 1.72), (.66, .61, .5), ch=.015); G.box(E_, P, (x - .5, y - .31, 1.72), (x + .5, y + .31, 1.98), RED, ch=.02); col(x - .5, y - .31, x + .5, y + .31, 0, 2)
    for f in (-1, 1):
        n = (0, f, 0); yy = y + f * .272; sign(E_, 'pump', (x - f * -.0, yy, 1.17), .62, .93, n); sign(E_, f'num{i}', (x + .33 * f, y + f * .312, 1.85), .2, .2, n); sign(E_, 'price', (x - .1 * f, y + f * .312, 1.85), .5, .16, n); G.box(E_, 'plastic', (x - .28, min(yy, yy + f * .012), 1.2), (x + .28, max(yy, yy + f * .012), 1.44), DK); sign(E_, 'black', (x, yy + f * .001, .34), .5, .3, n, col=(2, 2, 2))
        sx = x + f * .42; g = node(f'nozzle{i}_{0 if f < 0 else 1}', sx, y + f * .34, 1.02)
        G.box(E_, 'plastic', (sx - .06, min(y + f * .27, y + f * .32), .92), (sx + .06, max(y + f * .27, y + f * .32), 1.2), DK, ch=.01)
        G.box(g, 'plastic', (sx - .018, y + f * .36 - .03, 1.0), (sx + .018, y + f * .36 + .03, 1.16), (.05, .3, .12), ch=.008); G.cyl(g, 'chrome', (sx, y + f * .35, 1.0), (sx, y + f * .33, .82), .011, n=8, col=STEEL); G.box(g, 'chrome', (sx - .006, y + f * .4, .98), (sx + .006, y + f * .41, 1.13), STEEL)
        G.tube(E_, 'rubber', [(sx, y + f * .36, 1.16), (sx + f * .08, y + f * .42, 1.3), (sx + f * .1, y + f * .42, .9), (sx + f * .08, y + f * .4, .45), (sx + f * .02, y + f * .38, .28), (sx - f * .05, y + f * .34, .5), (sx - f * .02, y + f * .3, 1.2), (sx, y + f * .28, 1.75)], .016, 6, DK)
        g = node(f'disp{i}_{0 if f < 0 else 1}', x, yy + f * .014, 1.32); G.rect(g, f'disp{i}', 'y', yy + f * .014, f, x - .25, x + .25, 1.22, 1.42, uv=(0, 0, 1, 1) if f < 0 else (1, 0, 0, 1))
    G.rect(E_, 'light_pump', 'y', y - .315, -1, x - .47, x + .47, 1.965, 1.975, uv=(0, 0, 1, 1)); G.rect(E_, 'light_pump', 'y', y + .315, 1, x - .47, x + .47, 1.965, 1.975, uv=(0, 0, 1, 1)); anchor(f'pump{i}', x, y)
pump(1, PX[0], ISL[0]); pump(2, PX[1], ISL[0]); pump(3, PX[0], ISL[1]); pump(4, PX[1], ISL[1]); [light('B', 'POINT', (x, y + s * .7, 1.35), .15, 1.6, (.4, 1, .55)) for x in PX for y in ISL for s in (-1, 1)]
# paint and stains on the asphalt: collected into assets/tex/lot.png by world_finish.py
LINES, STAINS = [], []
for x in (6.2, 9.0, 11.8, 14.6, 17.4): LINES.append((x - .06, -6.4, x + .06, -2.0))
for x in (7.6, 10.4, 13.2, 16.0): G.box(E_, 'concrete', (x - .9, -2.35, LZ), (x + .9, -2.15, .02), ch=.03); col(x - .9, -2.35, x + .9, -2.15, 0, .15, 'low'); anchor(f'park{int((x - 7.6) / 2.8 + .1)}', x, -4.75, LZ, face(0, 1))
for x0, x1 in ((-21.2, -9), (9, 21.2)): LINES.append((x0 + .4, -24.85, x1 - .4, -24.6))
for x, y, s in [(-3.5, -8.3, 1.1), (3.2, -8.6, .8), (-2.9, -17.5, 1.3), (3.9, -17.2, .9), (7.6, -4.6, .9), (10.5, -5, 1.2), (13.1, -4.4, .7), (-9, -14, 1.4), (0, -12.6, .9), (-14, -8, 1.1)]: STAINS.append((x, y, s))
prop('airpump', -11.6, -5.2, LZ, face(.6, -1), 1, 'airpump'); col(-11.9, -5.5, -11.3, -4.9, 0, 1.7); anchor('airpump', -11.6, -5.2, .9); G.box(E_, 'concrete', (-12.1, -5.7, -.3), (-11.1, -4.7, -.04), ch=.02)
# roadside sign
SGX, SGY = -14.5, -21.8
for x in (SGX - 1.1, SGX + 1.1): G.box(E_, 'metal_rust', (x - .09, SGY - .09, -.3), (x + .09, SGY + .09, 7.2), (.5, .45, .4)); col(x - .12, SGY - .12, x + .12, SGY + .12)
G.box(E_, 'paint', (SGX - 1.75, SGY - .16, 4.15), (SGX + 1.75, SGY + .16, 7.25), (.3, .06, .05), ch=.03, skip=''); G.box(E_, 'paint', (SGX - 1.55, SGY - .13, 3.0), (SGX + 1.55, SGY + .13, 4.0), (.16, .15, .14), ch=.02, skip='')
for f in (-1, 1): g = node(f'roadsign{0 if f < 0 else 1}', SGX, SGY + f * .165, 5.7); sign(g, 'road', (SGX, SGY + f * .165, 5.7), 3.36, 2.94, (0, f, 0)); sign(g, 'price', (SGX, SGY + f * .135, 3.5), 2.95, .92, (0, f, 0)); light('B', 'AREA', (SGX, SGY + f * .35, 5.6), (3, 2.6), 34, (1, .93, .78), (math.radians(90 if f > 0 else -90), 0, 0))
# payphone
PPX, PPY = 18.6, -22.4
prop('payphone', PPX, PPY, LZ + .04, face(-.35, 1), 1.12, 'payphone'); col(PPX - .3, PPY - .3, PPX + .3, PPY + .3, 0, 1.7); anchor('payphone', PPX, PPY + .1, 1.1, face(-.35, 1)); G.box(E_, 'concrete', (PPX - .7, PPY - .6, -.3), (PPX + .7, PPY + 1.0, LZ + .04), ch=.02)
G.cyl(E_, 'metal_rust', (PPX + .95, PPY - .6, -.2), (PPX + .95, PPY - .6, 4.6), .06, .045, col=(.5, .5, .48)); G.tube(E_, 'metal_rust', [(PPX + .95, PPY - .6, 4.6), (PPX + .8, PPY - .45, 4.85), (PPX + .3, PPY - .1, 4.9)], .035, 6, (.5, .5, .48)); G.lathe(E_, 'metal_rust', (PPX + .2, PPY, 4.74), [(.2, 0), (.12, .12), (.04, .18), (0, .18)], 12, (.4, .4, .38)); G.lathe(E_, 'light_payphone', (PPX + .2, PPY, 4.68), [(0, 0), (.07, .02), (.09, .07)], 10); light('B', 'POINT', (PPX + .2, PPY + .02, 4.62), .1, 130, (1, .66, .32)); col(PPX + .88, PPY - .67, PPX + 1.02, PPY - .53)
# dumpster enclosure (behind, toward the trees)
EX, EY = 8.2, 20.6
for a, b in [((EX - 2, EY + 1.3, -.3), (EX + 2, EY + 1.5, 1.7)), ((EX - 2, EY - 1.1, -.3), (EX - 1.8, EY + 1.3, 1.7)), ((EX + 1.8, EY - 1.1, -.3), (EX + 2, EY + 1.3, 1.7))]: G.box(E_, 'brick', a, b, (.75, .72, .7)); col(a[0], a[1], b[0], b[1], 0, 1.7)
G.rect(E_, 'concrete', 'z', LZ + .02, 1, EX - 2, EX + 2, EY - 1.4, EY + 1.3, (.7, .7, .68)); prop('dumpster', EX - .2, EY + .35, LZ + .02, 0, 1, 'dumpster'); col(EX - 1.3, EY - .25, EX + .9, EY + .9, 0, 1.4); anchor('dumpster', EX - .2, EY - .3, 1.1); prop('trashbag', EX + 1.3, EY + .3, LZ, 1); prop('trashbag', EX + 1.35, EY + .8, LZ, 2.2, .9); prop('tyre', EX - 1.6, EY - 1.4, LZ, .3)
# employee parking on the west side, service road
anchor('mycar', -16.4, 5.2, LZ, face(.15, -1)); [G.box(E_, 'wood_old', (-20.6 + i * 2.7, 9.6, -.2), (-18.1 + i * 2.7, 9.85, .16), (.6, .58, .52)) for i in range(3)]
# across the road: billboard, motel
BX, BY = -40, -52; th = .5
g = 'far'; c, s = math.cos(th), math.sin(th); Q = lambda u, v, z: (BX + u * c - v * s, BY + u * s + v * c, z)
for u in (-4, 0, 4): G.cyl(g, 'wood_old', Q(u, 0, -1), Q(u, 0, 4), .16, n=8); G.cyl(g, 'wood_old', Q(u, -2.2, -1), Q(u, 0, 3.6), .1, n=6)
G.sign(g, 'signs', A, 'billboard', Q(-1.27, .2, 5.5), 7.45, 4, (-s, c, 0), crop=(0, 0, .745, 1)); G.sign(g, 'signs', A, 'billboard', Q(4.55, .2, 5.15), 1.2, 3.3, (-s, c, 0), crop=(.88, .0, 1, .82)); [G.poly(g, 'wood_old', [Q(-5, .12, z), Q(5, .12, z), Q(5, .12, z + .22), Q(-5, .12, z + .22)][::-1]) for z in (3.6, 4.6, 5.6, 6.6, 7.2)]
MX, MY = 46, -62
G.wall(g, 'plaster_dirty', 'y', MY, 1, MX - 18, MX + 18, -.3, 2.9, [(MX - 17 + i * 4.4, MX - 16.1 + i * 4.4, -.3, 2.1) for i in range(8)] + [(MX - 15.7 + i * 4.4, MX - 14.1 + i * 4.4, .9, 2.0) for i in range(8)], (.45, .5, .48)); G.wall(g, 'plaster_dirty', 'x', MX - 18, -1, MY - 7, MY, -.3, 2.9, col=(.45, .5, .48)); G.poly(g, 'roof', [(MX - 18.6, MY + 1.6, 2.8), (MX + 18.6, MY + 1.6, 2.8), (MX + 18.6, MY - 3.5, 4.4), (MX - 18.6, MY - 3.5, 4.4)]); G.rect(g, 'wood_old', 'z', 2.79, -1, MX - 18.6, MX + 18.6, MY, MY + 1.6)
for i in range(8): G.rect(g, 'paint', 'y', MY - .12, 1, MX - 17 + i * 4.4, MX - 16.1 + i * 4.4, -.3, 2.1, (.2, .1, .08)); (G.rect(g, 'plastic', 'y', MY - .1, 1, MX - 15.7 + i * 4.4, MX - 14.1 + i * 4.4, .9, 2.0, (.02, .025, .03)) if i != 5 else G.rect(node('motelwin', MX, MY, 0), 'light_motel', 'y', MY - .1, 1, MX - 15.7 + i * 4.4, MX - 14.1 + i * 4.4, .9, 2.0, uv=(0, 0, 1, 1))); G.cyl(g, 'wood_old', (MX - 18 + i * 5.1, MY + 1.5, -.3), (MX - 18 + i * 5.1, MY + 1.5, 2.8), .06, n=6)
G.cyl(g, 'metal_rust', (MX - 22, MY + 12, -.5), (MX - 22, MY + 12, 6), .12, n=8); G.box(g, 'paint', (MX - 23.7, MY + 11.8, 3.6), (MX - 20.3, MY + 12.2, 6.3), DK); sign(g, 'motel', (MX - 22, MY + 12.21, 4.95), 3.3, 2.6, (0, 1, 0)); sign(g, 'motel', (MX - 22, MY + 11.79, 4.95), 3.3, 2.6, (0, -1, 0))
def post(name, x, y, z, w, h, n, g='far', zc=2.1):
    G.box(g, 'metal_rust', (x - .025, y - .025, z - .4), (x + .025, y + .025, z + zc + h / 2), (.55, .55, .52)); n = Vector(n).normalized(); sign(g, name, (x + n.x * .03, y + n.y * .03, z + zc), w, h, n); G.sign(g, 'signs', A, 'white', (x + n.x * .028, y + n.y * .028, z + zc), w, h, -n, col=(.4, .4, .4))
post('route9', 24, -26.6, -.4, .6, .6, (1, 0, 0)); post('speed', -30, -26.6, -.4, .6, .75, (-1, 0, 0)); post('mile9', -26, -26.7, -.4, .25, .6, (-1, 0, 0))
# the road out back
BWX, BWY = -2.0, 24.6
for sx in (-1.7, 1.7): G.box(E_, 'wood_old', (BWX + sx - .07, BWY - .07, -.4), (BWX + sx + .07, BWY + .07, 1.35))
g = node('barrier', BWX, BWY, 0); [G.box(g, 'wood_old', (BWX - 2.0, BWY - .1, z), (BWX + 2.0, BWY - .06, z + .22), (.8, .78, .7), skip='') for z in (.45, .95)]; sign(g, 'closed', (BWX, BWY - .115, .82), 1.25, .62, (0, -1, 0)); g = node('bwsign', BWX + 2.6, BWY + .4, 0); G.box(g, 'metal_rust', (BWX + 2.58, BWY + .38, -.4), (BWX + 2.63, BWY + .43, 2.6), (.5, .5, .48)); sign(g, 'blackwood', (BWX + 2.6, BWY + .37, 2.42), 1.3, .26, (0, -1, 0)); sign(g, 'blackwood', (BWX + 2.6, BWY + .44, 2.42), 1.3, .26, (0, 1, 0)); anchor('blackwood', BWX, BWY)
# neon
def neon(node_, text, font, size, loc, rad=.018, mat='neon_red', rot=(math.pi / 2, 0, 0), space=1.0):
    cu = bpy.data.curves.new(node_, 'FONT'); cu.body = text; cu.font = bpy.data.fonts.load(f'{FONTS}/{font}.ttf', check_existing=True); cu.size = size; cu.fill_mode = 'NONE'; cu.bevel_depth = rad; cu.bevel_resolution = 1; cu.resolution_u = 3; cu.align_x = 'CENTER'; cu.space_character = space
    o = bpy.data.objects.new(node_, cu); o.location = loc; o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); return o
NE = [neon('neon_a', 'Miller’s', 'Yellowtail', 2.1, (-.35, -.16, 4.62)), neon('neon_open', 'OPEN', 'Anton', .34, (4.25, -.045, 1.72), .008, space=1.12), neon('neon_beer', 'HOT COFFEE', 'Anton', .2, (-2.8, -.045, 2.12), .006, 'neon_amber', space=1.12)]
for x in (-2.6, -.4, 1.8): G.cyl(E_, 'metal_rust', (x, .0, PT - .1), (x, -.1, 5.9), .02, n=6, col=(.4, .4, .4)); G.cyl(E_, 'metal_rust', (x, .9, RT), (x, -.05, 5.4), .015, n=6, col=(.4, .4, .4))
[G.cyl(E_, 'metal_rust', (-3.2, -.09, z), (2.4, -.09, z), .012, n=6, col=(.4, .4, .4)) for z in (4.9, 5.6)]
light('B', 'AREA', (-.35, -.5, 5.2), (4.6, 1.1), 60, (1, .1, .05), (math.radians(-90), 0, 0)); light('B', 'AREA', (4.25, .1, 1.85), (.8, .3), 3.2, (1, .14, .07), (math.radians(90), 0, 0)); light('B', 'AREA', (4.25, -.2, 1.85), (.8, .3), 5, (1, .14, .07), (math.radians(-90), 0, 0)); light('B', 'AREA', (-2.8, -.2, 2.2), (.8, .2), 2, (1, .5, .1), (math.radians(-90), 0, 0))
# blinds over the window beside the counter
g = node('blinds', -5.67, .03, 2.5); [G.poly(g, 'plastic', [(-7.0, .02, 2.47 - i * .06), (-4.36, .02, 2.47 - i * .06), (-4.36, .055, 2.445 - i * .06), (-7.0, .055, 2.445 - i * .06)], col=(.72, .68, .56)) for i in range(28)]; anchor('blinds', -5.67, .1, 1.6)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'world_finish.py')).read())
