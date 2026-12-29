"""The workshop: furnaces, benches, barrels, ladders."""
from mats import *
from reg import tex, put, Anim
from terrain import STONE, ashlar
from wood import WOOD, IRON, Join, planks_ix, grain
from fluids import FIRE

def shell(key, r=STONE):
    """Dressed-stone casing with a rolled rim."""
    y, x = np.mgrid[0:S, 0:S]; ix = np.clip(ashlar(r, key, 2, 2, (0, 8), 1, chips=2, tone=0)[0], 0, 5); e = np.minimum(np.minimum(x, 31 - x), np.minimum(y, 31 - y)); ix = np.where(e < 2, np.where(x + y < 31, 5, 2), ix); ix = np.where(e == 2, np.where(x + y < 31, 1, 4), ix); return paint(r, ix)
def mouth(im, y0, y1, lit, arch=True, bars=True):
    s = Spr(); x0, x1 = 7, 25; dk = ramp('#0e0b12', '#1b161d', '#2b232a'); rimr = STONE[4:7]
    out = [(x0 - 2, y1 + 1), (x0 - 2, y0 + 3), (x0 + 1, y0 - 2), (x1 - 1, y0 - 2), (x1 + 2, y0 + 3), (x1 + 2, y1 + 1)]; inn = [(x0, y1), (x0, y0 + 3), (x0 + 2, y0), (x1 - 2, y0), (x1, y0 + 3), (x1, y1)]
    s.poly(out, rimr, bevel=2); s.poly(inn, dk, bevel=2, amb=.3)
    if lit:
        for i, x in enumerate((9.5, 13, 16.5, 20, 23)): h = (y1 - y0) * (.62, .9, .7, .95, .6)[i]; [s.leaf(x, y1 + .6, x + (.6 if i % 2 else -.6), y1 - h * f, 5.2 * f, FIRE[k:k + 3], rib=False, belly=.3) for f, k in ((1, 0), (.7, 2), (.42, 3))]
    if bars:
        for x in (11, 16, 21): s.stroke([(x, y0), (x, y1)], 1.4, 1.4, IRON[1:5])
    s.stroke([(x0 - 2, y1 + 1), (x1 + 2, y1 + 1)], 1.8, 1.8, STONE[1:3]); return over(im, s.render())
P = lambda n, f, *a: put('block/' + n, lambda: f(*a))
def furnace(lit):
    im = mouth(shell('fur'), 18, 28, lit); s = Spr(); s.poly([(8, 6), (24, 6), (24, 11), (8, 11)], STONE[:3], bevel=1, amb=.2); [s.stroke([(x, 6.4), (x, 10.8)], 1.3, 1.3, STONE[3:6]) for x in (11, 14.4, 17.8, 21.2)]; return over(im, s.render())
P('furnace_front', furnace, 0); P('furnace_front_on', furnace, 1); P('furnace_side', shell, 'fur'); P('furnace_top', shell, 'furt')
OAK = WOOD['oak']
def bench(kind):
    if kind == 'top':
        j = Join('oak', key='ctt', vert=False); j.frame(2); im = paint(WOOD['spruce'], np.clip(j.ix, 0, 6)); s = Spr()
        s.poly([(5, 5), (27, 5), (27, 27), (5, 27)], WOOD['spruce'][:3], bevel=1, amb=.3)
        for a in range(3):
            for b in range(3): x, y = 6 + a * 7, 6 + b * 7; s.poly([(x, y), (x + 6, y), (x + 6, y + 6), (x, y + 6)], OAK[2:], bevel=1.1, amb=.42 + .1 * ((a + b) % 2))
        for x, y, sx, sy in ((1, 1, 1, 1), (31, 1, -1, 1), (1, 31, 1, -1), (31, 31, -1, -1)): s.poly([(x, y), (x + 6 * sx, y), (x, y + 6 * sy)], IRON[2:6], bevel=1); s.blob(x + 1.9 * sx, y + 1.9 * sy, .6, .6, 0, IRON[:1])
        return over(im, s.render())
    im = paint(OAK, planks_ix('oak', 1)); im[:7] = paint(WOOD['spruce'], planks_ix('spruce'))[:7]; im[7, :, :3] = OAK[0]; s = Spr(); lg = WOOD['spruce'][1:5]
    for x in (0, 28): s.poly([(x, 8), (x + 4, 8), (x + 4, 32), (x, 32)], lg, bevel=1)
    if kind == 'front': s.poly([(8, 13), (23, 13), (23, 18.5), (8, 20)], IRON[2:6], bevel=1); [s.poly([(x, 19.6), (x + 2, 19.4), (x + 1, 21.4)], IRON[1:4], bevel=0) for x in range(8, 22, 2)]; s.poly([(20, 11), (26, 11), (26, 20), (22, 20)], WOOD['jungle'][1:6], bevel=1.4)
    else: s.stroke([(11, 12), (11, 27)], 2.4, 2.4, WOOD['jungle'][1:6]); s.poly([(6.5, 10), (15.5, 10), (15.5, 15), (6.5, 15)], IRON[1:6], bevel=1.4); s.stroke([(21, 17), (21, 28)], 2.4, 2.8, WOOD['mangrove'][1:6]); s.stroke([(21, 9.5), (21, 17)], 1.6, 1.4, IRON[3:6])
    r = s.render(); return over(im, rim(r, .45, .15))
P('crafting_table_top', bench, 'top'); P('crafting_table_front', bench, 'front'); P('crafting_table_side', bench, 'side')
def barrel(k):
    r = WOOD['spruce']
    if k == 'side':
        j = Join('spruce', key='bar'); j.boards(8); im = paint(r, np.clip(j.ix, 0, 6)); y = np.arange(S)
        for y0 in (3, 24): im[y0:y0 + 5] = paint(IRON, np.broadcast_to(np.array([4, 3, 2, 2, 0])[:, None], (5, S)).copy()); im[y0 + 2, 4::8, :3] = IRON[5]
        im[0, :, :3] = r[5]; im[31, :, :3] = r[0]; return im
    j = Join('spruce', key='bat'); j.boards(8); j.sink(3, 3, 29, 29); j.frame(1); im = j.out(); s = Spr()
    if k == 'open': s.poly([(5, 5), (27, 5), (27, 27), (5, 27)], ramp('#120c0c', '#1d1411', '#2b1e17'), bevel=3, amb=.3)
    elif k == 'top': s.blob(16, 16, 2.6, 2.6, 0, IRON[2:]); s.blob(16, 16, 1.2, 1.2, 0, IRON[:1])
    return over(im, s.render())
for n, k in (('side', 'side'), ('top', 'top'), ('top_open', 'open'), ('bottom', 'bottom')): P('barrel_' + n, barrel, k)
@tex('block/ladder')
def ladder():
    s = Spr(); r = WOOD['oak'][1:6]; rope = ramp('#8a744a', '#b59c68', '#dbc48e')
    for y in (4, 12, 20, 28): s.stroke([(2.5, y + .4), (29.5, y - .2)], 3.4, 3.4, r, k=.6)
    for x in (6, 26): s.stroke([(x, -1), (x, 33)], 3.8, 3.8, WOOD['spruce'][1:6], k=.6); [(s.stroke([(x - 2, y - 1.6), (x + 2, y + 1.6)], 1.1, 1.1, rope), s.stroke([(x + 2, y - 1.6), (x - 2, y + 1.6)], 1.1, 1.1, rope[1:])) for y in (4, 12, 20, 28)]
    return rim(s.render(), .4, .1)
