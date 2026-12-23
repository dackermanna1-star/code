"""Small moving things: turnstile tripod, exit-gate leaf, reader glass, cans, cup, loose newspaper, one rat.  dyn.py <tex> <repo>/assets"""
import sys, json, math, numpy as np
from geo import *
tex, out = sys.argv[1:3]; g = Geo(json.load(open(f'{tex}/signs.json')), json.load(open(f'{tex}/decals.json'))); g.nolm = True; g.S = 1024; X, Y, Z = np.eye(3)
# tripod: hub at origin, first arm along -z, other two hanging; spin axis (0,-r2,-1)/|.|
g.chunk = 'arm'; ax = nrm(A(0, -math.sqrt(2), -1)); g.lathe([(.0, 0), (.062, .0), (.066, .012), (.060, .05), (.035, .075), (0, .08)][::1], (0, 0, 0), 20, 'rail'); hub = g.parts[-1]; up = Y; v = np.cross(up, ax); c = up @ ax; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); R = np.eye(3) + K + K @ K / (1 + c); hub['P'] = hub['P'] @ R.T - ax * .03; hub['N'] = hub['N'] @ R.T
r2 = math.sqrt(.5)
for d in (A(0, 0, -1), A(r2, -r2, 0), A(-r2, -r2, 0)): g.tube([d * .03, d * .46, d * .475, d * .48], [.0195, .0195, .014, .004], 14, 'rail')
# exit gate leaf, hinge on the y axis, leaf extends along +z
g.chunk = 'leaf'; w, h = .90, 2.02
for a, b in (((-.02, .06, .02), (.02, h, .06)), ((-.02, .06, w - .04), (.02, h, w)), ((-.02, .06, .06), (.02, .10, w - .04)), ((-.02, 1.02, .06), (.02, 1.06, w - .04)), ((-.02, h - .04, .06), (.02, h, w - .04))): g.box(a, b, 'rail', bev=.004)
for z in np.arange(.14, w - .08, .10): g.tube([(0, .10, z), (0, h - .04, z)], .0085, 8, 'rail')
g.box((-.055, .98, .08), (-.02, 1.06, w - .10), 'paint', HEX('#7c1f1a'), bev=.006); g.box((-.075, 1.0, .12), (-.055, 1.04, w - .14), 'rail', bev=.004); q = g.signs['exitgate'] if 'exitgate' in g.signs else None
for nm, sx in (('emerg', -1), ('emerg', 1)):
    if nm in g.signs: s = g.signs[nm]; hh = .16; ww = hh * s['w'] / s['h']; g.sign(nm, A(sx * .024, 1.62 + hh / 2, .45) - (Z if sx > 0 else -Z) * -ww / 2 * 1, (Z if sx < 0 else -Z) * ww, -Y * hh)
g.chunk = 'post'
g.box((-.035, 0, -.035), (.035, 2.10, .035), 'rail', bev=.004); g.box((-.06, 0, -.06), (.06, .012, .06), 'rail')
# fixed infill panel along +z, .82 long
g.chunk = 'panel'
for yy in (.08, 1.0, 1.98): g.box((-.02, yy - .02, 0), (.02, yy + .02, .82), 'rail', skip='zZ')
for z in np.arange(.06, .8, .11): g.tube([(0, .1, z), (0, 1.96, z)], .0085, 8, 'rail')
def can(nm): q = g.signs[nm]; g.lathe([(.0265, -.061), (.033, -.052), (.033, .049), (.027, .060)], (0, 0, 0), 22, 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p']); g.lathe([(.027, .060), (.0255, .0615), (.024, .058), (0, .057)], (0, 0, 0), 22, 'rail'); g.lathe([(0, -.056), (.02, -.057), (.0255, -.0615), (.0265, -.061)], (0, 0, 0), 22, 'rail'); g.box((-.009, .0575, -.004), (.009, .0592, .016), 'rail')
g.chunk = 'can1'; can('can1'); g.chunk = 'can2'; can('can2')
g.chunk = 'cup'; q = g.signs['cup']; g.lathe([(.029, -.054), (.030, -.05), (.0415, .044)], (0, 0, 0), 22, 'sign', uv=[a * 8 for a in q['u']], layer=SIGN + q['p']); g.lathe([(.0425, .042), (.045, .045), (.045, .05), (.040, .054), (.036, .058), (0, .058)], (0, 0, 0), 22, 'plastic', (.9, .9, .88)); g.lathe([(0, -.053), (.029, -.054)], (0, 0, 0), 14, 'plastic', (.85, .82, .72))
# loose newspaper sheet, two-sided, softly curled
for i, nm in enumerate(('news1', 'news2')):
    g.chunk = f'sheet{i}'; q = g.signs[nm]; m, n = 9, 11; W, H = .29, .38; u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m)); rng = np.random.default_rng(i + 3); y = .020 * np.sin(u * 2.1 + i) * np.cos(v * 1.7) + .028 * u ** 2 * (1 - i * .6) + .02 * v ** 3 * i + .004 * rng.normal(size=u.shape); P = np.stack([u * W / 2, y, v * H / 2], -1); N = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)); N /= np.linalg.norm(N, axis=-1, keepdims=True); U = [a * 8 for a in q['u']]
    uv = (U[0] + (U[2] - U[0]) * (u + 1) / 2, U[1] + (U[3] - U[1]) * (v + 1) / 2); g.patch(P, N, (W, H), 'sign', uv=uv, layer=SIGN + q['p']); g.patch(P[:, ::-1] - N[:, ::-1] * .0006, -N[:, ::-1], (W, H), 'sign', uv=(uv[0], uv[1]), layer=SIGN + q['p'], tint=(.92, .9, .85))
# rat, nose toward +x, feet at y=0
FUR = (.20, .165, .135); PINK = (.52, .36, .32)
g.chunk = 'rat'; prof = [(.0, -.105), (.018, -.103), (.032, -.092), (.041, -.07), (.044, -.045), (.041, -.018), (.034, .010), (.028, .032), (.027, .05), (.026, .064), (.020, .083), (.012, .099), (.006, .108), (0, .111)]
g.lathe(prof, (0, .044, 0), 18, 'rubber', tuple(min(1, c * 5) for c in FUR), axis='x'); p = g.parts[-1]; x = p['P'][:, 0]; p['P'][:, 1] = .042 + (p['P'][:, 1] - .044) * .92 + .006 * np.sin(x * 14 + 1.4) - .012 * np.clip((x - .05) / .06, 0, 1); p['P'][:, 1] = np.maximum(p['P'][:, 1], .008)
for s in (-1, 1):
    g.lathe([(0, 0), (.011, .001), (.0125, .004), (.010, .006), (0, .005)], (.052, .066, s * .016), 12, 'plastic', PINK, axis='x'); g.lathe([(0, -.0035), (.0035, 0), (0, .0035)], (.078, .053, s * .0165), 8, 'plastic', (.03, .02, .02))
    for xx in (.042, -.062): g.tube([(xx, .028, s * .026), (xx + .004, .012, s * .031), (xx + .016, .005, s * .032)], [.0085, .0055, .0035], 7, 'plastic', PINK)
t = np.linspace(0, 1, 12); g.tube([(-.10 - .17 * a, .034 - .028 * min(1, a * 3), .03 * math.sin(a * 4.2)) for a in t], [.0055 - .0045 * a for a in t], 7, 'plastic', PINK)
print(g.export(f'{out}/geo/dyn.bin'))
