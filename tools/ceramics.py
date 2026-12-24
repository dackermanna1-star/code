"""Pans, seats, urinals, basins. Local frame: x sideways, +y away from the wall, z up."""
import numpy as np, math
from meshlib import *
def fbm(p, f, seed=0):
    r = np.random.default_rng(seed); o = 0
    for i in range(4): k = r.normal(0, 1, 3) * f * (1.7 ** i); o = o + np.sin(p @ k + r.uniform(0, 6)) * np.sin(p @ np.roll(k, 1) * .83 + r.uniform(0, 6)) / (1.5 ** i)
    return o * .4
def pan_sdf(p, low=False):
    out = loft(p, [(0, .118, .19, .20, .40), (.02, .115, .185, .20, .40), (.08, .098, .165, .19, .40), (.17, .098, .17, .19, .405), (.26, .135, .205, .20, .43), (.33, .165, .228, .21, .45), (.375, .178, .238, .215, .455), (.40, .180, .24, .215, .455)], 2.15)
    z = p[..., 2]; out = smax(out, z - .400, .012); out = smax(out, -z, .004)
    out = smin(out, sd_box(p, (0, .17, .30), (.165, .15, .098), .03), .05)                       # shelf under the cistern
    out = smin(out, sd_box(p, (0, .16, .12), (.075, .14, .20), .035), .05)                        # trap housing
    for s in (-1, 1): out = smin(out, sd_cap(p, (s * .062, .20, .10), (s * .070, .40, .205), .038), .045)
    cav = loft(p, [(.12, .030, .035, .035, .36), (.17, .052, .060, .055, .365), (.215, .088, .115, .095, .39), (.27, .122, .165, .135, .425), (.335, .146, .195, .16, .447), (.356, .148, .196, .162, .45), (.364, .137, .185, .150, .45), (.375, .131, .180, .146, .45), (.42, .131, .180, .146, .45)], 2.1)
    cav = smax(cav, .125 - z, .02); out = smax(out, -cav, .010)
    return out
def pan(hole=False):
    def f(p):
        d = pan_sdf(p)
        if hole: q = p - np.array([0, .60, .105]); d = smax(d, -(np.linalg.norm(q * [1, .6, 1.15], axis=-1) - .042 - .008 * fbm(p, 90, 2)), .003)
        return d
    m = mesh_sdf(f, (-.2, 0, -.004), (.2, .72, .42), .0042, "ceramic", 26000); r2 = (m.v[:, 0]**2 + ((m.v[:, 1] - .45) * .74)**2) ** .5; z = m.v[:, 2]
    ins = np.clip((.149 - r2) / .01, 0, 1) * (z > .12); wl = .205   # inside: scale ring + streaks under the rim
    m.mask[:, 1] = np.clip(ins * (np.exp(-((z - wl) / .016) ** 2) * 1.3 + np.exp(-((z - .30) / .07) ** 2) * .55 + (z < wl) * 1.0) + (1 - ins) * np.exp(-z / .05) * .6 + np.exp(-((z - .37) / .03) ** 2) * (m.v[:, 1] > .5) * .35, 0, 1)
    m.mask[:, 0] = np.clip((1 - ins) * (np.exp(-z / .06) * .9 + .22) + ins * (z < wl + .02) * .35, 0, 1); m.mask[:, 2] = ins * (z < wl + .012); return m
def bowl_water(level=.205, a=.080, f=.105, b=.088, yc=.385, mat="water"):
    t = np.linspace(0, TAU, 40, endpoint=False); r = np.array([1.12, .8, .45, 0]); V = []
    for k in r: V.append(np.c_[np.cos(t) * a * k, yc + np.sin(t) * np.where(np.sin(t) > 0, f, b) * k, np.full(40, level) + .0012 * np.exp(-((k - 1.1) / .1) ** 2)])
    v = np.vstack(V); fc = grid(40, 4, wrap_u=True); return M(v, fc, np.tile([0, 0, 1.], (len(v), 1)), mat)
def seat(gap=False, mat="plastic_white"):
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; o = egg(x, y, .187, .245, .235, .455, 2.15); i = egg(x, y, .118, .165, .135, .455, 2.05); dz = np.abs(z - .010) - .0105 + .10 * np.maximum(0, -i - .0) * 0; d = smax(smax(o, -i, .012), dz + .0025 * np.clip(-o / .03, 0, 1) * 0, .010)
        if gap: d = smax(d, -sd_box(p, (0, .70, .01), (.052, .14, .1), .03), .012)
        return d
    m = mesh_sdf(f, (-.2, .2, -.008), (.2, .72, .03), .0032, mat, 9000); m.mask[:, 0] = .15 + .3 * (m.v[:, 2] < .004); m.mask[:, 1] = .35 * np.exp(-((m.v[:, 1] - .66) / .06) ** 2) + .15; m.mask[:, 3] = .5; return m
def lid():
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; o = egg(x, y, .186, .245, .24, .455, 2.15); d = smax(o, np.abs(z - .008) - .008, .010); return smax(d, -smax(o + .012, z - .005, .006), .003)
    m = mesh_sdf(f, (-.2, .2, -.006), (.2, .72, .022), .003, "plastic_white", 8000); m.mask[:, 0] = .15; m.mask[:, 3] = .5; return m
def cistern(w=.40, d=.17, h=.36, mat="ceramic", lidded=True, taper=.02):
    def f(p):
        k = 1 - taper * (1 - p[..., 2] / h) / (w * .5); q = p.copy(); q[..., 0] = p[..., 0] / k; o = sd_box(q, (0, d / 2 + .012, h / 2), (w / 2, d / 2, h / 2), .028)
        if not lidded: o = smax(o, -sd_box(p, (0, d / 2 + .012, h / 2 + .06), (w / 2 - .014, d / 2 - .014, h / 2), .02), .004)
        return o
    ms = [mesh_sdf(f, (-w/2 - .02, 0, -.01), (w/2 + .02, d + .03, h + .01), .0045, mat, 7000)]
    if lidded: ms.append(mesh_sdf(lambda p: sd_box(p, (0, d / 2 + .014, h + .016), (w / 2 + .010, d / 2 + .010, .018), .013), (-w/2 - .03, 0, h - .01), (w/2 + .03, d + .04, h + .04), .004, mat, 5000))
    m = join(ms); m.mask[:, 0] = .22 + .2 * np.exp(-((m.v[:, 2] - h) / .01) ** 2); m.mask[:, 3] = .4; return m
def urinal():
    H = .60
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        # outer body: section depth/half-width change with height
        from scipy.interpolate import PchipInterpolator as Pc
        zz = np.clip(z, 0, H); w = Pc([0, .06, .16, .32, .5, .6], [.075, .115, .160, .172, .165, .155])(zz); dp = Pc([0, .06, .14, .24, .40, .6], [.12, .21, .300, .315, .255, .215])(zz)
        o = (np.abs(x / w) ** 2.5 + np.abs(np.maximum(y, 0) / dp) ** 2.5) ** .4; o = (o - 1) * np.minimum(w, dp); o = smax(smax(o, -y, .004), np.maximum(-z, z - H), .03)
        # bowl opening seen from the front, deeper towards the drain
        wi = Pc([.08, .14, .24, .40, .50, .56], [.05, .105, .135, .130, .100, .02])(np.clip(z, .08, .56)); di = Pc([.08, .12, .2, .4, .56], [.05, .025, .030, .045, .08])(np.clip(z, .08, .56)); c = np.maximum((np.abs(x / wi) ** 2.3 - 1) * wi * .45, di - y); c = smax(c, np.maximum(.085 - z, z - .545), .03)
        front = Pc([0, .16, .22, .30, .6], [.30, .275, .20, .14, .12])(np.clip(z, 0, .6)); o = smax(o, -c, .013); return o
    m = mesh_sdf(f, (-.19, -.004, -.01), (.19, .34, .62), .0045, "ceramic", 20000); x, y, z = m.v.T; ins = (np.abs(x) < .125) & (y > .02) & (z > .07) & (z < .55) & (m.n[:, 1] > -.2) & (y < .25)
    m.mask[:, 1] = np.clip(ins * (np.exp(-((z - .13) / .05) ** 2) * 1.2 + np.exp(-(x / .035) ** 2) * .75 + .18) + .25 * np.exp(-((z - .02) / .05) ** 2), 0, 1); m.mask[:, 0] = np.clip(.2 + ins * np.exp(-((z - .10) / .03) ** 2) * .8 + .5 * np.exp(-z / .04), 0, 1); m.mask[:, 2] = ins * np.exp(-((z - .1) / .06) ** 2) * .8; return m
def basin():
    """oval drop-in basin; z=0 is the counter surface, wall side at -y"""
    def f(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; o = egg(x, y, .262, .205, .205, 0, 2.2); fl = smax(o, np.abs(z - .004) - .014, .014); r = np.sqrt((x / .240) ** 2 + ((y - .012) / .175) ** 2 + (z / .150) ** 2); body = (r - 1.09) * .15; body = smax(body, z - .004, .004); d = smin(fl, body, .01)
        cav = (np.sqrt((x / .222) ** 2 + ((y - .014) / .160) ** 2 + ((z - .012) / .150) ** 2) - 1) * .15; d = smax(d, -cav, .012); d = smax(d, -(np.sqrt(x**2 + (y - .014)**2) - .021), .003) ; d = smax(d, -sd_cap(p, (0, -.13, -.045), (0, -.2, -.045), .008), .003); return d
    m = mesh_sdf(f, (-.275, -.22, -.17), (.275, .22, .025), .0045, "ceramic", 20000); x, y, z = m.v.T; r = np.hypot(x / .22, (y - .014) / .16); m.mask[:, 1] = np.clip(np.exp(-np.hypot(x, y - .014) / .055) * 1.1 + .7 * np.exp(-(x / .02) ** 2) * (y < .02) * (z < 0) + .25 * (z < -.02), 0, 1)
    m.mask[:, 0] = np.clip(.10 + .75 * np.exp(-((r - 1.22) / .05) ** 2) + .55 * np.exp(-np.hypot(x, y - .014) / .04) + .2 * (z < -.02), 0, 1); m.mask[:, 2] = (z < -.05) * .6; return m
