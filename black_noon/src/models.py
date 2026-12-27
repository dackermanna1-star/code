"""Hard-surface military models: fighter, cockpit, missile, tank, attack helicopter, police car, troop truck. All generic designs."""
import numpy as np, math
from core import *
from city import m_plain
def mats():
    def camo(g):
        n = g.noise(g.coord(), .55, 2.0, .5); c = g.ramp(n, [(.40, (.085, .115, .150)), (.48, (.12, .155, .19)), (.56, (.055, .080, .115))]); pn = g.coord(); x, y, z = g.sep(pn)
        ln = ((x * .8).fract() < .012) + ((y * .55).fract() < .010); d = g.noise(pn, 6.0, 4.0, .6); return g.bsdf(g.mix(ln.sat() * .7, g.scale(c, .75 + .5 * d), (.02, .025, .03)), .42, .25, spec=.5)
    def green(g):
        n = g.noise(g.coord(), 1.1, 3.0, .55); c = g.ramp(n, [(.42, (.050, .062, .034)), (.50, (.075, .060, .040)), (.58, (.030, .038, .024))], 'LINEAR'); d = g.noise(g.coord(), 9.0, 4.0, .65); return g.bsdf(g.scale(c, .6 + .9 * d), .62, .15)
    return dict(jet=material('jetskin', camo), arm=material('armour', green), dark=m_plain('gunmetal', (.028, .030, .034), .38, .7, noise=8.0), glass=m_plain('canopy', (.010, .014, .018), .04, 0.0, coat=1.0), burn=m_plain('nozzle', (.05, .045, .04), .35, .9), red=m_plain('navred', (.2, 0, 0), .4, emit=(1, .05, .02), estr=22.0), grn=m_plain('navgrn', (0, .2, 0), .4, emit=(.05, 1, .3), estr=18.0),
                rub=m_plain('rubber', (.018, .018, .018), .85, noise=6.0), wht=m_plain('polwhite', (.72, .72, .70), .22, coat=.6), blk=m_plain('polblack', (.012, .012, .014), .18, coat=.7), head=m_plain('headlight', (.8, .8, .8), .2, emit=(1, .93, .80), estr=30.0), tail=m_plain('taillight', (.2, 0, 0), .2, emit=(1, .04, .02), estr=9.0),
                bar=material('lightbar', lambda g: g.bsdf((.25, .01, .01), .2, emit=(1, .03, .02), estr=g.sep(g.obj('Color'))[0] * 60.0)), mis=m_plain('missile', (.62, .62, .60), .4), tip=m_plain('missiletip', (.10, .10, .11), .25))
def section(y, w, h, zc=0.0, p=2.4, k=20, xc=0.0):
    a = np.arange(k) / k * 2 * math.pi; c, s = np.cos(a), np.sin(a); return np.c_[xc + np.sign(c) * abs(c) ** (2 / p) * w, np.full(k, y), zc + np.sign(s) * abs(s) ** (2 / p) * h]
def wing(mb, root0, root1, tip0, tip1, t0, t1, mat, n=(0, 0, 1)):
    """Four-point wing: leading/trailing at root and tip, diamond-ish profile with thickness."""
    n = np.asarray(n, float); R = []
    for a, b, t in ((root0, root1, t0), (tip0, tip1, t1)):
        a, b = np.asarray(a, float), np.asarray(b, float); R.append([a, a * .7 + b * .3 + n * t, a * .3 + b * .7 + n * t * .8, b, a * .3 + b * .7 - n * t * .8, a * .7 + b * .3 - n * t])
    mb.loft(R, mat)
def jet(M):
    """Twin-tail fighter, nose toward -Y, ~15 m long."""
    mb = MB(); S = section; mb.loft([S(-8.6, .02, .02, -.10), S(-8.0, .16, .15, -.10), S(-7.0, .38, .36, -.06), S(-5.8, .56, .56, .02), S(-4.6, .68, .72, .08), S(-3.0, .80, .80, .08, 2.8), S(-1.0, 1.00, .78, .05, 3.2), S(1.5, 1.25, .70, .02, 3.6), S(4.0, 1.30, .60, .0, 3.6), S(5.6, 1.18, .50, .0, 3.2), S(6.3, 1.05, .40, .0, 3.0)], 0)
    mb.loft([S(-6.1, .05, .04, .52), S(-5.6, .30, .28, .60), S(-4.8, .42, .52, .66), S(-3.8, .44, .60, .66), S(-2.8, .38, .46, .64), S(-1.4, .22, .16, .70)], 1)
    for m in (1, -1):
        mb.loft([S(-3.7, .36, .50, -.08, 5, 16, m * 1.12), S(-3.4, .42, .56, -.10, 5, 16, m * 1.14), S(-1.0, .52, .58, -.12, 4, 16, m * 1.05), S(2.0, .58, .56, -.08, 3.4, 16, m * .85), S(5.0, .56, .52, -.02, 2.6, 16, m * .72), S(6.4, .50, .48, .0, 2, 16, m * .70)], 0)
        mb.add(S(-3.72, .32, .45, -.08, 5, 16, m * 1.12), [[0, i, i + 1] for i in range(1, 15)], 2)
        mb.loft([S(6.2, .50, .48, 0, 2, 20, m * .70), S(7.1, .44, .42, 0, 2, 20, m * .70), S(7.0, .36, .34, 0, 2, 20, m * .70), S(6.2, .30, .28, 0, 2, 20, m * .70)], 3, cap=True)
        wing(mb, (m * 1.0, -2.6, .10), (m * 1.1, 4.4, .06), (m * 5.0, 2.3, -.02), (m * 5.0, 4.1, -.02), .17, .05, 0)
        wing(mb, (m * .8, -4.6, .22), (m * 1.2, -1.6, .16), (m * 1.42, -2.7, .14), (m * 1.42, -1.6, .14), .05, .02, 0)
        wing(mb, (m * 1.1, 4.8, .02), (m * 1.1, 6.9, .02), (m * 3.0, 6.7, -.02), (m * 3.0, 7.7, -.02), .09, .03, 0)
        wing(mb, (m * 1.05, 3.2, .45), (m * 1.05, 6.2, .40), (m * 1.85, 5.6, 2.75), (m * 1.85, 6.9, 2.75), .09, .03, 0, (m * .95, 0, -.3))
        mb.box((m * 5.0, 2.2, -.02), (.06, .5, .06), 4 if m > 0 else 5); mb.cyl((m * 3.4, 0.2, -.36), (m * 3.4, 3.6, -.36), .11, .11, 10, 6); mb.cyl((m * 3.4, -.25, -.36), (m * 3.4, .2, -.36), .01, .11, 10, 7); mb.box((m * 3.4, 2.0, -.18), (.08, 1.8, .22), 0); mb.cyl((m * 2.3, 0.0, -.40), (m * 2.3, 3.4, -.40), .11, .11, 10, 6); mb.cyl((m * 2.3, -.45, -.40), (m * 2.3, 0, -.40), .01, .11, 10, 7)
        for a in (0, math.pi / 2): 
            for x in (3.4, 2.3): mb.box((m * x, 3.3, -.38), (.5, .3, .02), 6, rot=np.array([[math.cos(a + .78), 0, math.sin(a + .78)], [0, 1, 0], [-math.sin(a + .78), 0, math.cos(a + .78)]]))
    return mb.mesh('jet', [M['jet'], M['glass'], M['dark'], M['burn'], M['red'], M['grn'], M['mis'], M['tip']], True)
def missile(M):
    mb = MB(); mb.cyl((0, -1.5, 0), (0, 1.5, 0), .11, .11, 16, 0); mb.loft([section(-2.05, .008, .008, k=16, p=2), section(-1.9, .06, .06, k=16, p=2), section(-1.7, .095, .095, k=16, p=2), section(-1.5, .11, .11, k=16, p=2)], 1); mb.cyl((0, 1.5, 0), (0, 1.62, 0), .085, .095, 16, 1); mb.cyl((0, -1.05, 0), (0, -.95, 0), .114, .114, 16, 2)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4; d = np.array([math.cos(a), 0, math.sin(a)]); n = np.array([-math.sin(a), 0, math.cos(a)])
        wing(mb, d * .10 + [0, 1.0, 0], d * .10 + [0, 1.5, 0], d * .38 + [0, 1.28, 0], d * .38 + [0, 1.52, 0], .012, .006, 0, n); wing(mb, d * .10 + [0, -.7, 0], d * .10 + [0, -.4, 0], d * .26 + [0, -.52, 0], d * .26 + [0, -.4, 0], .010, .005, 0, n)
    return mb.mesh('missile', [M['mis'], M['tip'], M['tail']], True)
def tank(M):
    """Main battle tank, gun toward -Y. Returns (hull, turret) meshes."""
    mb = MB(); prof = lambda x: [[x, -3.7, .95], [x, -3.35, 1.42], [x, -1.4, 1.52], [x, 3.3, 1.52], [x, 3.6, 1.1], [x, 3.4, .55], [x, -3.0, .50]]
    mb.loft([prof(-1.15), prof(1.15)], 0); mb.box((0, -.0, 1.38), (3.5, 6.6, .22), 0); mb.box((0, 2.4, 1.60), (2.4, 1.9, .16), 1)
    for m in (1, -1):
        mb.box((m * 1.62, .0, 1.18), (.10, 6.6, .56), 0); mb.box((m * 1.45, -3.35, 1.25), (.34, .10, .16), 3)
        pts = [(-3.35, .82), (-2.9, .30), (-2.5, .10), (2.5, .10), (3.0, .34), (3.4, .82), (3.1, 1.10), (-3.0, 1.10)]; mb.loft([[[m * 1.45 - .29, y, z] for y, z in pts], [[m * 1.45 + .29, y, z] for y, z in pts]], 2)
        for y in np.linspace(-2.3, 2.3, 6): mb.cyl((m * 1.70, y, .42), (m * 1.78, y, .42), .32, .30, 18, 1)
        for y in np.arange(-2.6, 2.7, .17): mb.box((m * 1.45, y, .07), (.60, .09, .07), 2)
    hull = bevel(mb.mesh('tankhull', [M['arm'], M['dark'], M['rub'], M['head']]), .02); mb = MB()
    sec = lambda z, s: [[-1.05 * s, -1.75 * s, z], [1.05 * s, -1.75 * s, z], [1.55 * s, -.5, z], [1.50 * s, 1.9, z], [-1.50 * s, 1.9, z], [-1.55 * s, -.5, z]]
    mb.loft([sec(0, .92), sec(.12, 1.0), sec(.62, .94), sec(.70, .80)], 0); mb.box((0, -1.8, .34), (.72, .5, .44), 0); mb.cyl((0, -1.9, .36), (0, -3.6, .36), .115, .10, 16, 0); mb.cyl((0, -3.6, .36), (0, -4.3, .36), .15, .15, 16, 0); mb.cyl((0, -4.3, .36), (0, -6.5, .36), .09, .08, 16, 0); mb.cyl((0, -6.5, .36), (0, -6.62, .36), .11, .11, 16, 0); mb.cyl((0, -6.60, .36), (0, -6.625, .36), .080, .080, 16, 2)
    mb.cyl((.6, .4, .7), (.6, .4, .92), .36, .33, 18, 0); mb.cyl((-.55, .3, .7), (-.55, .3, .85), .30, .30, 18, 0); mb.box((-.9, -.9, .82), (.34, .42, .30), 1); mb.box((0, 2.15, .36), (2.4, .5, .5), 1)
    mb.cyl((-1.1, 1.5, .7), (-1.1, 1.7, 3.2), .012, .006, 5, 1); mb.cyl((.62, .0, 1.02), (.62, -1.1, 1.05), .035, .03, 8, 1)
    for m in (1, -1):
        for q in range(3): mb.cyl((m * 1.45, .1 + q * .22, .45), (m * 1.72, .1 + q * .22 - .05, .62), .055, .055, 10, 1)
    return hull, bevel(mb.mesh('tankturret', [M['arm'], M['dark'], M['rub'], M['head']]), .015)
def heli(M):
    """Tandem-seat attack helicopter, nose toward -Y; returns (body, rotor, tail rotor)."""
    mb = MB(); S = section
    mb.loft([S(-5.6, .08, .10, -.25), S(-5.2, .30, .36, -.20), S(-4.2, .46, .62, -.05, 3), S(-2.6, .56, .86, .10, 3.2), S(-.8, .72, .98, .16, 3.4), S(1.2, .70, .90, .22, 3.2), S(2.6, .46, .58, .36, 2.6), S(5.0, .26, .34, .52, 2.2), S(8.2, .16, .22, .70, 2)], 0)
    mb.loft([S(-4.7, .10, .06, .42, 3), S(-4.3, .34, .30, .60, 3.4), S(-3.3, .40, .42, .78, 3.4), S(-3.1, .40, .46, .92, 3.4), S(-2.0, .40, .48, 1.10, 3.4), S(-1.2, .28, .20, 1.10, 3)], 1)
    for m in (1, -1):
        mb.loft([S(-1.2, .10, .16, .95, 3, 14, m * .70), S(-.8, .30, .34, .95, 3, 14, m * .74), S(1.4, .30, .32, .95, 3, 14, m * .70), S(2.0, .20, .22, .95, 2, 14, m * .66)], 0)
        wing(mb, (m * .6, -.6, .02), (m * .6, .6, .02), (m * 2.6, -.4, -.10), (m * 2.6, .5, -.10), .10, .05, 0)
        mb.cyl((m * 1.5, -1.0, -.42), (m * 1.5, .8, -.42), .27, .27, 18, 2); mb.cyl((m * 1.5, -1.03, -.42), (m * 1.5, -1.0, -.42), .22, .22, 18, 3)
        for q in (-.14, .14):
            for z in (-.14, .14): mb.cyl((m * 2.4 + q, -1.0, -.42 + z), (m * 2.4 + q, .7, -.42 + z), .09, .09, 10, 4)
        mb.cyl((m * .5, -1.6, -.7), (m * 1.05, -1.5, -1.35), .06, .05, 8, 2); mb.cyl((m * .98, -1.5, -1.4), (m * 1.16, -1.5, -1.4), .30, .30, 16, 5); wing(mb, (m * .1, 7.2, .55), (m * .1, 7.9, .55), (m * 1.6, 7.4, .55), (m * 1.6, 7.9, .55), .05, .03, 0)
    wing(mb, (0, 7.2, .7), (0, 8.4, .7), (0, 8.4, 2.5), (0, 9.0, 2.5), .10, .05, 0, (1, 0, 0)); mb.cyl((0, -4.6, -.75), (0, -4.6, -.35), .20, .16, 12, 2); mb.cyl((0, -4.7, -.72), (0, -6.2, -.78), .05, .045, 8, 2); mb.cyl((0, -.2, 1.0), (0, -.2, 2.0), .16, .12, 12, 2); mb.cyl((0, -.2, 1.9), (0, -.2, 2.08), .42, .36, 14, 2); mb.box((0, -4.9, -.55), (.3, .1, .16), 6); mb.box((0, 8.7, 2.55), (.1, .2, .1), 7)
    body = mb.mesh('heli', [M['arm'], M['glass'], M['dark'], M['tip'], M['mis'], M['rub'], M['head'], M['red']], True); mb = MB()
    for k in range(4): a = k * math.pi / 2; c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); mb.box(R @ [3.7, 0, 0], (6.8, .46, .05), 0, rot=R)
    blade = mb.mesh('rotor', [M['dark']]); mb = MB()
    for k in range(4): a = k * math.pi / 2; c, s = math.cos(a), math.sin(a); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); mb.box(R @ [0, .75, 0], (.04, 1.4, .2), 0, rot=R)
    return body, blade, mb.mesh('trotor', [M['dark']])
def car(M, police=True, col=None):
    """Sedan; police livery with red bar. Front toward -Y. Returns (body, lightbar)."""
    mb = MB(); W = .88; low = [(-2.35, .30, .52), (-2.30, .28, .72), (-1.9, .26, .82), (-.95, .25, .92), (.9, .25, .95), (1.9, .26, .93), (2.28, .30, .86), (2.34, .34, .55)]
    ring = lambda y, z0, z1, w: [[-w, y, z0], [w, y, z0], [w * 1.0, y, (z0 * .45 + z1 * .55)], [w * .93, y, z1], [-w * .93, y, z1], [-w * 1.0, y, (z0 * .45 + z1 * .55)]]
    ws = (.72, .82, .87, W, W, .87, .82, .74); mb.loft([ring(y, a, b, w) for (y, a, b), w in zip(low, ws)], 0)
    cab = [(-1.05, .90, .92, .80), (-.35, .90, 1.36, .66), (.05, .90, 1.43, .64), (.75, .90, 1.40, .64), (1.55, .90, .95, .78)]; mb.loft([[[-.82, y, z0], [.82, y, z0], [w, y, z1], [-w, y, z1]] for y, z0, z1, w in cab], 2); mb.loft([[[-w * 1.01, y, z1 - .02], [w * 1.01, y, z1 - .02], [w * .96, y, z1 + .025], [-w * .96, y, z1 + .025]] for y, z0, z1, w in cab[1:4]], 0 if not police else 1)
    if police: mb.box((0, -.05, .42), (1.785, 3.4, .34), 1)
    for m in (1, -1):
        for y in (-1.42, 1.42): mb.cyl((m * .70, y, .33), (m * .90, y, .33), .33, .33, 20, 3); mb.cyl((m * .90, y, .33), (m * .915, y, .33), .20, .19, 12, 4)
        mb.box((m * .58, -2.30, .66), (.34, .12, .13), 5); mb.box((m * .60, 2.31, .74), (.36, .08, .13), 6)
    paint = m_plain(f'paint{col}', col, .18, .2, coat=.8) if col else M['blk']
    body = bevel(mb.mesh('car', [M['blk'] if police else paint, M['wht'], M['glass'], M['rub'], M['mis'], M['head'], M['tail']]), .025, 2, .5); mb = MB(); mb.box((-.36, 0, 1.52), (.56, .26, .13), 0, .85); mb.box((.36, 0, 1.52), (.56, .26, .13), 0, .85); return body, mb.mesh('bar', [M['bar']])
def cockpit(M):
    """Interior seen by the pilot looking toward -Y; eye at origin."""
    mb = MB(); mb.loft([[[x * w, y, z] for x, z in ((-1, -.75), (-1, z0), (-.72, z0 + .10), (0, z0 + .13), (.72, z0 + .10), (1, z0), (1, -.75))] for y, w, z0 in ((-1.15, .30, -.40), (-.80, .44, -.33), (-.62, .47, -.34))], 0)
    for x, z, w, h in ((-.22, -.46, .20, .20), (.22, -.46, .20, .20), (0, -.56, .20, .18)): mb.box((x, -.60, z), (w + .03, .03, h + .03), 1); mb.add([[x - w / 2, -.582, z - h / 2], [x + w / 2, -.582, z - h / 2], [x + w / 2, -.582, z + h / 2], [x - w / 2, -.582, z + h / 2]], [[0, 1, 2, 3]], 2, [[[0, 0], [1, 0], [1, 1], [0, 1]]])
    for m in (1, -1): mb.box((m * .56, -.2, -.44), (.18, 1.9, .30), 0); mb.cyl((m * .13, -.86, -.24), (m * .13, -.90, .02), .008, .008, 8, 1)
    for a in np.arange(12) / 12 * math.pi: pass
    t = np.linspace(-.12, math.pi + .12, 26); mb.loft([[[math.cos(a) * r, y, math.sin(a) * r * .98 - .28] for r, y in ((.70, -1.02 + .30 * math.sin(a)), (.76, -1.02 + .30 * math.sin(a)), (.76, -.94 + .30 * math.sin(a)), (.70, -.94 + .30 * math.sin(a)))] for a in t], 1, False)
    mfd = material('mfd', lambda g: g.bsdf((.01, .01, .01), .2, emit=g.mix(((g.sep(g.uv())[0] * 9.0).fract() < .08) + ((g.sep(g.uv())[1] * 9.0).fract() < .08) + (g.vec('DISTANCE', g.uv(), (.5, .5, 0)) * 6.0).fract().smooth(.9, 1.0), (.0, .012, .006), (.08, .85, .35)), estr=1.1)); return mb.mesh('cockpit', [M['dark'], m_plain('frame', (.035, .038, .042), .45, .4), mfd], True)
