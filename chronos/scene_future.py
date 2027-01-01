"""EARTH, 1,000,000,000 AD - SPECULATIVE reconstruction (moist-greenhouse scenario).
Basis: the Sun will be ~10% more luminous; 3-D climate models put the moist/runaway greenhouse threshold roughly 1-1.5+ Gyr ahead; weathering draws CO2 below what
vascular plants need, and the atmosphere may have lost its oxygen again. So: no plants or animals, oceans shrinking into hypersaline brines, thick evaporites, oxidised and
deeply eroded strata, a water-vapour-loaded pale-orange sky. Only salt-loving microbes might still tint the brine rose. Continents are unrecognisable (a future supercontinent has come and gone)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flora import *
ZW = -.10; SUN_AZ, SUN_EL = 14, 29
_r = np.random.default_rng(77); CX, CY = _r.uniform(0, 1, (64, 64)), _r.uniform(0, 1, (64, 64))
def voro(x, y):
    """F2-F1: ridged salt polygons"""
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); d1 = np.full(x.shape, 9.); d2 = np.full(x.shape, 9.)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1): a, b = xi + i, yi + j; d = np.hypot(a + .15 + .7 * CX[a & 63, b & 63] - x, b + .15 + .7 * CY[a & 63, b & 63] - y); d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d, d1)
    return d2 - d1
def base(x, y):
    R = np.hypot(x, y); z = .10 * fbm(x / 7, y / 7, 1, 3, seed=2) + .02; lake = 1 - sst(-4, 5, 7.5 - np.hypot((x + 10.5) / 1.5, (y - 15)) * .62 + 2.4 * fbm(x / 6, y / 6, 1, 3, seed=3)) ; lake2 = 1 - sst(-3, 4, 4.5 - np.hypot((x - 5.5) / 1.7, (y - 9.5)) * .9 + 2. * fbm(x / 4, y / 4, 1, 3, seed=4)); lk = 1 - np.minimum(lake, lake2); far = sst(28, 46, y - 6 * fbm(x / 20, x * 0, 1, 2, seed=5)) * (1 - sst(330, 480, y + .3 * np.abs(x))) * sst(-.28, -.08, fbm(x / 120, y / 60, 1, 3, seed=6)); lk = np.maximum(lk, far); return z * (1 - lk) - .34 * lk, lk
def hf(x, y):
    R = np.hypot(x, y); z, lk = base(x, y); wx, wy = x + .35 * fbm(x / 1.1, y / 1.1, 1, 3, seed=7), y + .35 * fbm(x / 1.1 + 9, y / 1.1, 1, 3, seed=8); e = voro(wx / 1.25, wy / 1.25); rid = np.exp(-(e / .075) ** 1.3); land = 1 - sst(.15, .6, lk); nr = 1 - sst(50, 120, R)
    z = z + nr * land * (rid * (.055 + .03 * fbm(x / .25, y / .25, 1, 4, seed=9)) - .018 * (1 - np.exp(-e * 3)) + .008 * fbm(x / .12, y / .12, 1, 4, seed=10)); rim = np.exp(-((z - ZW - .015) / .02) ** 2) * nr; z = z + .03 * rim * (.5 + fbm(x / .09, y / .09, 1, 4, seed=11))
    # dissected plateau: stepped cliffs and talus, hard and soft beds
    d = sst(330, 900, R + 160 * fbm(x / 300, y / 300, 1, 4, seed=12)); A = np.degrees(np.arctan2(-x, y)); m = fbm(x / 1100 + 3.1, y / 1100, 1, 7, .52, seed=13) + .34 * sst(900, 3800, R) + .10 * np.cos(np.radians((A - 38) * 5)); h = 520 * np.clip(m + .02, 0, 1.2) ** 1.15; can = np.abs(fbm(x / 420, y / 420, 1, 6, .5, seed=14)); h = h * sst(.01, .13, can); st = 62.; q = h / st + .55 * fbm(x / 800, y / 800, 1, 3, seed=15); f = q - np.floor(q); step = np.floor(q) + np.where(f < .58, .30 * (f / .58) ** 1.6, .30 + .70 * sst(.58, .78, f)); hs = st * step; hs = hs + 5 * fbm(x / 26, y / 26, 1, 6, .6, seed=16) * sst(5, 40, hs); return z + d * np.maximum(hs - 8, 0)
def H(x, y): return hf(np.asarray(x, float), np.asarray(y, float))
def build():
    S = reset(26); r = np.random.default_rng(3); m, g, b = new_mat('ground'); P = g('ShaderNodeNewGeometry').outputs['Position']; at = lambda n: g('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    c1, r1, h1 = pbr(g, 'snow_03', .9, detile=False, sat=.2); n1 = g.noise(P, 2.2, 7, .66); salt = g.mix(.5, c1, (.80, .745, .68)); salt = g.mix(at('dust'), salt, g.ramp(n1, [(.35, (.50, .29, .17)), (.6, (.66, .46, .31))])); salt = g.mix(at('pink'), salt, (.66, .30, .24))
    c2, r2, h2 = pbr(g, 'rock_face_03', 120, box=True, detile=False, sat=.55, val=1.0); z = g('ShaderNodeSeparateXYZ', {0: P}).outputs[2]; lay = g.noise(g('ShaderNodeCombineXYZ', {2: g.m('ADD', z, g.m('MULTIPLY', g.noise(P, .004, 4), 60))}).outputs[0], .036, 5, .75); band = g.ramp(lay, [(.30, (.30, .10, .055)), (.42, (.62, .30, .15)), (.5, (.86, .70, .52)), (.56, (.50, .19, .09)), (.68, (.36, .17, .13)), (.8, (.80, .55, .36))]); rock = g.mix(.72, c2, band); rock = g.mix(1., rock, g.ramp(h2, [(.2, .55), (.7, 1.15)]), 'MULTIPLY'); rock = g.mix(at('talus'), rock, (.47, .26, .155)); c = g.mix(at('rock'), salt, rock)
    g.set(b, 'Base Color', c); g.set(b, 'Roughness', g.m('SUBTRACT', .8, g.m('MULTIPLY', at('wet'), .5))); g.set(b, 'Normal', bump(g, g.mix(at('rock'), g.m('ADD', g.m('MULTIPLY', h1, .02), g.m('MULTIPLY', g.noise(P, 55, 5, .7), .012)), g.m('MULTIPLY', h2, 5)), .9, 1.))
    em = g('ShaderNodeEmission', {'Color': (.62, .36, .30, 1)}); dp = g.m('MULTIPLY', g.ramp(g.m('SUBTRACT', ZW + .5 - .10, z), [(.47, 0), (.53, 1)]), g('ShaderNodeLightPath').outputs['Is Camera Ray']); g.set(next(n for n in g.n if n.type == 'OUTPUT_MATERIAL'), 'Surface', g('ShaderNodeMixShader', {0: dp, 1: b, 2: em}).outputs[0])
    def shade(x, y, z, nz): R = np.hypot(x, y); e = voro((x + .35 * fbm(x / 1.1, y / 1.1, 1, 3, seed=7)) / 1.25, (y + .35 * fbm(x / 1.1 + 9, y / 1.1, 1, 3, seed=8)) / 1.25); _, lk = base(x, y); return dict(dust=np.clip(.75 * sst(.05, .45, e) * sst(-.25, .25, fbm(x / 3.4, y / 3.4, 1, 4, seed=20)) * (1 - sst(.02, .4, lk)) + .5 * sst(120, 330, R), 0, .9), pink=.75 * np.exp(-((z - ZW - .01) / .035) ** 2) * sst(-.2, .2, fbm(x / .7, y / .7, 1, 4, seed=21)) * (R < 200), rock=sst(1.5, 10, z), talus=sst(.55, .8, nz) * .8, wet=1 - sst(ZW + .01, ZW + .07, z))
    polar_grid(hf, m, r0=.4, r1=11000, nr=1300, na=2000, ang=(-85, 85), shade=shade, focus=((1.2, 14, 1.8), (420, 5000, 4)))
    # wind-cut, iron-varnished rocks crusted with salt; salt pinnacles left by the retreating sea
    def crust(obs, sat, val, tint, lo, hi, am=1.):
        for mm in {m for o in obs for m in o.data.materials}:
            gg = N(mm.node_tree); bs = next(n for n in gg.n if n.type == 'BSDF_PRINCIPLED'); s = bs.inputs['Base Color'].links[0].from_socket; gg.set(bs, 'Base Color', gg.mix(1., gg('ShaderNodeHueSaturation', {'Saturation': sat, 'Value': val, 'Color': s}).outputs[0], tint, 'MULTIPLY')); snow_cap(mm, lo, hi, (.83, .755, .67), am, 5.)
        return obs
    bo = crust(ph('namaqualand_boulder_02', '', 1) + ph('namaqualand_boulder_03', '', 1) + ph('namaqualand_boulder_06', '', 1), .9, .8, (1.1, .78, .60), .62, .92, .85); led = crust(ph('coast_land_rocks_02', '', 3) + ph('coast_land_rocks_03', '', 3), .8, .95, (1.1, .76, .58), .55, .9, .9); pil = crust(ph('namaqualand_cliff_01', '', 1) + ph('coast_rocks_05', '', 3), .5, 1.5, (1.05, .84, .70), .18, .72, 1.)
    for (o, x, y, rz, s, dz) in ((bo[1], 4.3, 5.6, .5, .5, .25), (bo[0], -2.9, 6.2, 2.1, .45, .12), (bo[2], -2.1, 5.3, 1., .5, .06), (bo[2], 3.3, 4.8, 3., .4, .05), (bo[1], 15, 21, 2.2, 1.6, .7), (led[0], 12.5, 17, 2.6, 1., .4), (led[1], -19, 27, 1.2, 1.4, .5), (led[0], 21, 30, .5, 1.5, .5), (bo[0], 9.5, 14, 4., 1., .3), (bo[1], -25, 33, 1.1, 2.2, .9)): inst(o, (x, y, float(H(x, y)) - dz - .1 * s), rz, s)
    for (k, x, y, rz, s) in ((0, 20, 39, .3, (.42, .42, 1.5)), (0, 24, 43, 1.7, (.5, .5, 1.15)), (0, 16.5, 44, 2.9, (.35, .4, .9)), (0, -31, 52, .9, (.5, .5, 1.7)), (0, -36, 57, 2.2, (.6, .55, 1.25)), (0, -26, 60, 4., (.4, .4, .95)), (0, 52, 88, .4, (.8, .7, 2.4)), (0, 60, 97, 2., (.8, .8, 1.7)), (1, 18.5, 36.5, 1., (1.5, 1.5, 1.6)), (1, -29, 49, 2., (1.7, 1.7, 1.8)), (0, -70, 130, 1.2, (1.1, 1., 2.6)), (0, 5, 150, .2, (.9, .9, 2.2))): inst(pil[k], (x, y, min(float(H(x, y)), -.1) - .5), rz, s)
    st1 = crust(ph('namaqualand_stones_01', '', 1) + ph('namaqualand_rocks_01', '', 2), .9, .8, (1.1, .75, .58), .6, .95, .7); X = np.c_[r.uniform(-14, 14, 1600), r.uniform(.8, 24, 1600)]; X = X[(pn(X[:, 0] / 1.6, X[:, 1] / 1.6, 42) > .18) & (base(X[:, 0], X[:, 1])[1] < .3)]; scatter('stones', st1, np.c_[X, H(*X.T) - .01], r.uniform(.3, 1.3, len(X)), tilt=r.uniform(-3, 3, (len(X), 2)))
    sun(SUN_AZ, SUN_EL, 5.4, (1, .85, .66), 1.2); sky('kloofendal_28d_misty_puresky', .62, clamp=14., rot=skyrot(169, SUN_AZ), sat=.25, tint=(1.28, .84, .56), horizon=((1.20, .80, .55), .16, .75)); return S
if __name__ == '__main__': run('future', build, water=ZW)
