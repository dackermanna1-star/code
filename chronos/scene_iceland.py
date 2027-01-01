"""ICELAND, 20,000 BC (c. 22 ka, Last Glacial Maximum).
Evidence: ice covered essentially all of Iceland out to the shelf edge, ~1-1.5 km thick inland; only the highest basalt ridges stood
proud as nunataks. Subglacial volcanism built tuyas and dusted the ice with tephra (dark bands in the ice walls).
Topography is the REAL Vestrahorn massif, SE Iceland (AWS terrain tiles, ~8 m), flooded by ice so that only its true summits remain."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
SUN_AZ, SUN_EL = 60, 11; DN, ICE, HEAD, AT = eval(os.environ.get('SPOT', "('vestrahorn_c', 330., 300., (2650, -575))"))
D = DEM(DN, head=HEAD, at=AT)
# crevasses: x0, y0, angle, width, length, seed
CRV = ((4.2, 9.6, -.30, 1.15, 40, 1), (8.0, 19, -.22, 2.3, 70, 2), (-17, 31, -.12, 2.8, 64, 3), (12, 40, -.2, 3.6, 100, 4), (-30, 56, -.1, 4.4, 130, 5), (22, 72, -.16, 5.5, 170, 6), (-20, 100, -.12, 6, 200, 7), (40, 128, -.2, 7, 240, 8))
def crv_uv(x, y, c):
    x0, y0, a, w, L, sd = c; cs, sn = math.cos(a), math.sin(a); u = (x - x0) * cs + (y - y0) * sn; v = -(x - x0) * sn + (y - y0) * cs
    return u, v - crv_mid(u, sd), crv_w(u, w, L, sd)
def crv_mid(u, sd): return 1.9 * fbm(u / 14, u * 0, 1, 3, seed=40 + sd) + .16 * fbm(u / 1.1, u * 0, 1, 3, seed=50 + sd)
def crv_w(u, w, L, sd): return w / 2 * np.clip(1 - (2 * u / L) ** 2, 0, 1) ** .5 * (.8 + .5 * pn(u / 8, u * 0, 60 + sd))
def surf(x, y):
    R = np.hypot(x, y); z = 2.6 * fbm(x / 95, y / 95, 1, 4, seed=1) * sst(5, 70, R) + .2 * fbm(x / 9, y / 9, 1, 3, seed=2)
    a = .55; u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a); w = fbm(x / 5, y / 5, 1, 2, seed=5)
    sas = fbm(u / 2.6 + w * .5, v / .55 + w, 1, 5, .55, seed=6, ridge=True); pat = .35 + .65 * sst(-.2, .3, fbm(x / 14, y / 14, 1, 2, seed=8)); z = z + .075 * np.maximum(sas, -.1) * pat * (1 - sst(60, 200, R))
    return z + .7 * sst(25, 300, R) * fbm(x / 30, y / 30, 1, 4, seed=9)
def hf(x, y):
    R = np.hypot(x, y); z = surf(x, y); g = D(x, y) - ICE; det = sst(-30, 60, g)
    g = g + det * (20 * fbm(x / 130, y / 130, 1, 8, .56, seed=21, ridge=True) - 5)                                     # sub-DEM rock structure
    q = sst(-160, -20, g) * (1 - sst(-10, 30, g)) * sst(220, 420, R)                                                    # broken ice where the sheet drapes its bed
    z = z + 38 * sst(-420, -10, g) * sst(200, 900, R) + q * (7 * np.maximum(fbm(x / 22, y / 15, 1, 5, seed=15, ridge=True), 0) + 5 * np.round(2 * pn(x / 17, y / 12, 14)) / 2)
    k = 14.; return np.maximum(z, g) + k * .25 * np.clip(1 - np.abs(z - g) / k, 0, 1) ** 2
def cut(x, y):
    m = np.zeros(x.shape, bool)
    for c in CRV: u, v, w = crv_uv(x, y, c); m |= (np.abs(v) < w + .1) & (w > .02)
    return m
def shade(x, y, z, nz):
    R = np.hypot(x, y); g = D(x, y) - ICE; n = fbm(x / 26, y / 26, 1, 7, .62, seed=31); rock = sst(-5, 20, g) * sst(.0, .15, .80 - nz + .20 * n + .12 * fbm(x / 220, y / 220, 1, 3, seed=33))
    a = .55; u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    bare = .85 * sst(.20, .32, fbm(u / 7, v / 2.2, 1, 6, .6, seed=35)) * (1 - sst(80, 400, R)); br = sst(220, 420, R) * sst(.12, .5, 1 - nz) * (1 - sst(-10, 30, g))
    lay = .5 + .5 * fbm(x / 900, (z + 40 * fbm(x / 500, y / 500, 1, 3, seed=36)) / 16, 1, 4, .7, seed=37)
    return dict(ice=np.maximum(bare, br * .8) * (1 - rock), rock=rock, lay=lay)
def ice_mat(name, top_snow=True, bands=True, dirt=.72):
    m, g, b = new_mat(name); geo = g('ShaderNodeNewGeometry'); P = geo.outputs['Position']; zs = g('ShaderNodeSeparateXYZ', {0: P}).outputs[2]; n1 = g.noise(P, 1.1, 5, .62)
    ice = g.ramp(n1, [(.3, (.30, .55, .69)), (.5, (.56, .77, .86)), (.68, (.84, .92, .96))])
    dep = g.ramp(g.m('MULTIPLY', zs, -.1), [(0, (1, 1, 1)), (.35, (.40, .72, .90)), (1, (.05, .25, .48))]); ice = g.mix(1., ice, dep, 'MULTIPLY')
    if bands:
        w = g.noise(g('ShaderNodeCombineXYZ', {2: g.m('ADD', zs, g.m('MULTIPLY', n1, .5))}).outputs[0], 2.3, 5, .72); ice = g.mix(g.m('MULTIPLY', g.ramp(w, [(.55, 0), (.585, 1), (.62, .1), (.67, .85), (.70, 0)]), dirt), ice, (.045, .042, .04))
    r = .22
    if top_snow:
        f = g.ramp(g.m('ADD', g('ShaderNodeSeparateXYZ', {0: geo.outputs['Normal']}).outputs[2], g.m('MULTIPLY', g.m('SUBTRACT', n1, .5), .5)), [(.42, 0), (.62, 1)]); ice = g.mix(f, ice, (.89, .92, .955)); r = g.ramp(f, [(0, .2), (1, .6)])
    g.set(b, 'Base Color', ice); g.set(b, 'Roughness', r); b.inputs['Subsurface Weight'].default_value = .4; b.inputs['Subsurface Radius'].default_value = (.05, .14, .26); b.subsurface_method = 'BURLEY'
    g.set(b, 'Normal', bump(g, g.noise(P, 4.5, 6, .6), .55, .09)); return m
def crevasse(c, mat):
    x0, y0, a, w, L, sd = c; cs, sn = math.cos(a), math.sin(a); dist = math.hypot(x0, y0); du = max(.035, dist * .0035) * (2 if PREV else 1); u = np.arange(-L / 2 + .05, L / 2, du); mid, hw = crv_mid(u, sd), crv_w(u, w, L, sd); ramp_ = np.clip(hw / .25, 0, 1)
    D_ = np.concatenate([[-.75, -.5, -.28, -.12, -.03], np.linspace(.05, 1, 12) ** 1.4 * 1.2, 1.3 + np.linspace(0, 1, 60) ** 1.5 * (9 + w * 3)])
    for s in (-1, 1):
        U, K = np.meshgrid(u, D_, indexing='ij'); M, HW, RP = (np.repeat(q[:, None], len(D_), 1) for q in (mid, hw, ramp_)); out = np.clip(-K, 0, 1); dn = np.maximum(K, 0)
        nz_ = (.30 * fbm(U / 1.7, dn / 1.1 + s * 9, 1, 6, .55, seed=80 + sd) + .5 * fbm(U / 5, dn / 4 + s * 5, 1, 3, seed=90 + sd)) * sst(.0, 1.2, dn) * np.clip(HW, 0, 1.2); ov = .10 * np.exp(-((K - .12) / .16) ** 2)      # snow cornice overhang
        v = M + s * (np.maximum(HW * (1 - .55 * np.clip(dn / (9 + 3 * w), 0, 1)) + nz_ - ov, .01) + out * 1.0); X = x0 + U * cs - v * sn; Y = y0 + U * sn + v * cs
        Zs = surf(X, Y); lip = .09 * np.exp(-((K + .18) / .2) ** 2) * RP - .05 * sst(.45, .75, out); Z = Zs + lip - dn * RP
        n, k = U.shape; i = (np.arange(n - 1)[:, None] * k + np.arange(k - 1)[None]).ravel(); F = np.stack([i, i + k, i + k + 1, i + 1], 1); F = F if s > 0 else F[:, ::-1]
        link(mesh(f'crev{sd}{s}', np.stack([X, Y, Z], -1).reshape(-1, 3), F, mat))
def build():
    S = reset(64); m, g, b = new_mat('glacier'); P = g('ShaderNodeNewGeometry').outputs['Position']; at = lambda n: g('ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    sc, sr, sh = pbr(g, 'snow_02', 2.2, detile=False); snow = g.mix(.6, sc, (.90, .925, .955)); ice = g.ramp(sh, [(.3, (.42, .65, .76)), (.6, (.68, .84, .91))]); snow = g.mix(at('ice'), snow, ice)
    rc, rr, rh = pbr(g, 'rock_face_03', 95, box=True, detile=False, sat=.3, val=.42); rc = g.mix(1., rc, g.ramp(at('lay'), [(.35, (.5, .49, .5)), (.55, (1.15, 1.08, 1.02))]), 'MULTIPLY'); ro = at('rock'); c = g.mix(ro, snow, rc)
    g.set(b, 'Base Color', c); g.set(b, 'Roughness', g.m('SUBTRACT', .62, g.m('MULTIPLY', at('ice'), .35))); g.set(b, 'Normal', bump(g, g.mix(ro, g.m('MULTIPLY', sh, .03), g.m('MULTIPLY', rh, 5.)), .8, 1.))
    polar_grid(hf, m, r0=.35, r1=13000, nr=1500, ang=(-84, 90), shade=shade, cut=cut, focus=((450, 4500, 5),)); wall = ice_mat('crevasse_ice', dirt=.6)
    for c in CRV: crevasse(c, wall)
    # pressure-ridge ice cliffs with tephra layers: scanned cliff geometry, re-materialised as glacier ice
    im = ice_mat('ice_cliff', dirt=.85)
    def H(x, y): return float(hf(np.array([x]), np.array([y]))[0])
    cl = ph('namaqualand_cliff_02', '', 1) + ph('namaqualand_cliff_01', '', 1)
    for o in cl: o.data.materials.clear(); o.data.materials.append(im)
    q = np.random.default_rng(12)
    def serac(x, y, n, s0, spread):                                                                                        # jumbled, overlapping, never the same silhouette twice
        for i in range(n):
            k = q.integers(0, 2); s = s0 * q.uniform(.55, 1.15); px, py = x + q.normal(0, spread), y + q.normal(0, spread * .6)
            inst(cl[k], (px, py, H(px, py) - q.uniform(.8, 2.6) * s), q.uniform(-.9, .9), (s, s * q.uniform(.8, 1.4), s * q.uniform(.8, 1.35)), rx=q.uniform(-.10, .10), ry=q.uniform(-.13, .13))
    for (x, y, n, s0, sp) in ((23, 34, 3, .95, 4), (39, 50, 3, 1.3, 7), (-46, 84, 4, .9, 9), (8, 150, 5, 1.4, 20), (-80, 190, 5, 1.7, 22), (95, 170, 5, 1.8, 24), (-20, 300, 6, 2.4, 50), (150, 330, 6, 2.6, 50)): serac(x, y, n, s0, sp)
    rk = []                                                                                                                # frost-shattered basalt from the nunatak above, half drifted over
    for aid, lod in (('coast_land_rocks_02', 3), ('coast_land_rocks_03', 3), ('namaqualand_boulder_05', 1)):
        for o in ph(aid, '', lod):
            for mm in o.data.materials:
                gg = N(mm.node_tree); bs = next(n for n in gg.n if n.type == 'BSDF_PRINCIPLED'); s = bs.inputs['Base Color'].links[0].from_socket; gg.set(bs, 'Base Color', gg('ShaderNodeHueSaturation', {'Saturation': .3, 'Value': .36, 'Color': s}).outputs[0]); snow_cap(mm, .52, .72, scale=2.2)
            rk.append(o)
    for (x, y, s, k, rz) in ((-8.5, 15, .55, 0, .4), (-4.6, 10.6, 1.0, 2, 1.1), (-3.6, 11.4, .6, 2, 2.8), (-11, 19.5, .8, 1, 2.2), (-6.1, 12.3, 1.5, 2, 4.), (10, 47, 1.2, 1, .7)): inst(rk[k], (x, y, H(x, y) - .16 * s), rz, s)
    sky('kloppenheim_06_puresky', 1.1, rot=180 + 40 - SUN_AZ + 90 + float(os.environ.get('ROT', 0)), sat=.75, horizon=((.78, .86, .97), .06, .6)); sun(SUN_AZ, SUN_EL, 3.4, (1, .84, .66), .6); return S
if __name__ == '__main__': run('iceland', build)
