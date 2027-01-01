"""Assemble the whole yard once: meshes, car placements, trees, outer ground, colliders. Saves build/world.pkl for bake.py and export.py."""
import os, sys, time, json, pickle, numpy as np, cv2
from core import *
from layout import *
import buildings as B, props as PR, trees as TR
BLD = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/'


def outer():
    """Low detail continuation of the ground out to 130 m: heights, splat and mesh."""
    from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt
    G = np.load(BLD + 'ground.npz'); H = G['H']; R = 144.; n = 1152; px = 2 * R / n; c = (np.arange(n) + .5) * px - R; X, Y = np.meshgrid(c, c); r = np.random.default_rng(3)
    def ln(pts, w): m = np.zeros((n, n), np.uint8); q = ((np.array(pts) + R) / px * 16).astype(np.int32); cv2.polylines(m, [q], False, 255, max(1, int(round(w / px))), cv2.LINE_AA, 4); return m
    roads = [(ROAD[:3], 5.6), ([(-140, 13.6), (-50, 13.3), (-29, 13.3)], 5.8), ([(22.7, -22), (22.8, -30), (23, -60), (24, -140)], 5.8), ([(31, 17.4), (48, 17.5), (80, 20), (140, 24)], 4.2), ([(-20, -25), (-19.6, -40), (-21, -75), (-22, -140)], 2.6), ([(-62, 13), (-62, -140)], 5.4), ([(-62, 13), (-60, 140)], 5.4), ([(50, 17), (52, 140)], 5), ([(50, 17), (52, -140)], 5), ([(-140, -66), (140, -66)], 5.4)]
    m = np.max([ln(p, w) for p, w in roads], 0); d = (edt(m < 128) - edt(m >= 128)) * px
    nz = lambda s, k: (lambda a: a / a.std())(gf(np.random.default_rng(k).standard_normal((n, n)), s))
    a, b = nz(14, 1), nz(4, 2); q = np.clip((d + .1) / .5, 0, 1); h = .45 * q + .05 * a * q + .03 * b * q + np.exp(-((d - .75) / .5) ** 2) * (.22 + .10 * b) * (d > -.2); h = np.where(d < 0, .015 * b, h)
    # meet the detailed map at its border
    cx, cy = np.clip(X, GX0 + .06, GX1 - .06), np.clip(Y, GY0 + .06, GY1 - .06); dist = np.hypot(X - cx, Y - cy); He = gf(H, 6)[np.clip(((cy - GY0) / PX).astype(int), 0, GH - 1), np.clip(((cx - GX0) / PX).astype(int), 0, GW - 1)]; w = np.exp(-(dist / 2.2) ** 2); h = h * (1 - w) + He * w
    sp = cv2.resize(G['splat'], (400, 325), interpolation=cv2.INTER_AREA); se = sp[np.clip(((cy - GY0) / .16).astype(int), 0, 324), np.clip(((cx - GX0) / .16).astype(int), 0, 399)]
    S = np.stack([np.clip(-d / .6 + .5, 0, 1), np.clip(-d / 1.2, 0, 1) * np.clip(.35 + .16 * b, 0, 1), np.clip(-d / 1.5, 0, 1) * np.clip(.12 + .12 * b, 0, 1), np.clip(-d / 1.5, 0, 1) * np.clip(.15 * b - .1, 0, 1)], -1) * (1 - w[..., None]) + se * w[..., None]
    # mesh: non uniform lines, finer near the yard
    def axis(lo, hi):
        L = list(np.arange(lo + .4, hi - .39, 1.6)); L = [lo + .4] + L[1:] + [hi - .4]; s = .6; u = lo - .0
        left = []; x = lo
        while x > -R: left.append(x); x -= s; s = min(s * 1.06, 6)
        s = .6; x = hi; right = []
        while x < R: right.append(x); x += s; s = min(s * 1.06, 6)
        return np.unique(np.round([-R] + left[::-1] + L + right + [R], 3))
    gx, gy = axis(GX0, GX1), axis(GY0, GY1); MX, MY = np.meshgrid(gx, gy); hh = cv2.remap(h.astype(np.float32), ((MX + R) / px - .5).astype(np.float32), ((MY + R) / px - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    ins = (MX > GX0) & (MX < GX1) & (MY > GY0) & (MY < GY1); onb = ~ins & (MX >= GX0) & (MX <= GX1) & (MY >= GY0) & (MY <= GY1)
    hh[onb] = H[np.clip(((MY[onb] - GY0) / PX).astype(int), 0, GH - 1), np.clip(((MX[onb] - GX0) / PX).astype(int), 0, GW - 1)]; hh[ins] -= .12
    k = len(gx); jj, ii = np.meshgrid(np.arange(len(gy) - 1), np.arange(k - 1), indexing='ij'); q = (jj * k + ii).ravel(); xm, ym = ((gx[:-1] + gx[1:]) / 2)[ii.ravel()], ((gy[:-1] + gy[1:]) / 2)[jj.ravel()]
    q = q[~((xm > GX0 + .5) & (xm < GX1 - .5) & (ym > GY0 + .5) & (ym < GY1 - .5))]; F = np.concatenate([np.stack([q, q + 1, q + k + 1], 1), np.stack([q, q + k + 1, q + k], 1)]); V = np.stack([MX, MY, hh], -1).reshape(-1, 3); use = np.unique(F); rm = -np.ones(len(V), int); rm[use] = np.arange(len(use))
    return dict(v=V[use], i=rm[F], R=R, n=n, splat=S.astype(np.float32), H=h.astype(np.float32))


FAR = [  # background blocks: x0, x1, y0, y1, floors, facade id, seed
    (-58, -42, 24, 36, 5, 0, 1), (-96, -66, 23, 35, 9, 1, 2), (-54, -42, -26, 4, 9, 1, 3), (-84, -68, -60, 6, 9, 2, 4), (-136, -102, 24, 36, 9, 1, 5), (-120, -104, -50, 2, 5, 0, 6),
    (34, 48, 28, 40, 9, 2, 7), (62, 76, -30, 40, 9, 1, 8), (46, 58, -62, -12, 5, 0, 9), (56, 110, 48, 60, 9, 2, 10), (-40, 30, 58, 70, 9, 1, 11), (-100, -52, 62, 74, 9, 2, 12),
    (-12, 14, -62, -50, 5, 0, 13), (-52, -30, -62, -48, 9, 2, 14), (28, 42, -64, -46, 9, 1, 15), (-60, 60, -98, -84, 9, 2, 16), (34, 46, -96, -74, 9, 1, 17), (-10, 18, -128, -112, 14, 1, 18), (80, 96, -90, -30, 14, 1, 19), (-140, -124, -110, -40, 14, 2, 20), (2, 16, 84, 98, 14, 1, 21)]


def main():
    t = time.time(); G = np.load(BLD + 'ground.npz'); H = G['H']; K = B.Kit(); B.build(K); PR.build(K, H)
    gz = lambda x, y: float(H[int(np.clip((y - GY0) / PX, 0, GH - 1)), int(np.clip((x - GX0) / PX, 0, GW - 1))])
    for i, (x, y, sc, yaw) in enumerate(FIRS): TR.fir(K, x, y, gz(x, y) - .05, sc, i)
    O = outer(); oz = lambda x, y: float(O['H'][int((y + O['R']) / (2 * O['R'] / O['n'])), int((x + O['R']) / (2 * O['R'] / O['n']))])
    hz = lambda x, y: gz(x, y) if GX0 < x < GX1 and GY0 < y < GY1 else oz(x, y)
    cars = []; r = np.random.default_rng(5); pk = 0
    for k, (x, y, hd, mdl, paint, seed) in enumerate(CARS + CARS_OUT):
        q = np.random.default_rng(seed); a = np.radians(hd + q.normal(0, .7)); c, s = np.cos(a), np.sin(a); D = np.load(BLD + 'cars/%s.npz' % mdl); L = CAR_LEN[mdl]
        P = [hz(x + c * u * L * .29 - s * w * .66, y + s * u * L * .29 + c * w * .66) for u in (-1, 1) for w in (-1, 1)]; z = np.median(P) - .012; pit = np.clip((P[2] + P[3] - P[0] - P[1]) / 2 / (L * .58), -.02, .02); rol = np.clip((P[1] + P[3] - P[0] - P[2]) / 2 / 1.32, -.02, .02)
        ex = np.array([c, s, pit]); ex /= np.linalg.norm(ex); ey = np.array([-s, c, rol]); ey -= ex * (ex @ ey); ey /= np.linalg.norm(ey); ez = np.cross(ex, ey); M = np.stack([ex, ey, ez], 1)
        sv = 1 if mdl == 'sedan' or (mdl, k) in (('uaz', 8), ('logan', 9)) else 0
        cars.append(dict(model=mdl, pos=[x, y, float(z)], M=M, paint=paint, snow=sv, seed=int(seed), out=k >= len(CARS)))
        for px_, pz_, sg in D['plates']:
            pz_ += {('lada2105', -1): .055, ('vaz2104', -1): .045}.get((mdl, int(sg)), 0)
            F = Frame(np.array([x, y, z]) + M @ np.array([px_ + sg * .004, 0, pz_]), ex * sg); B.decal(K, F, 'plate%d' % (pk % 20), 0, 0, .52, .112, .001)
        pk += 1
        if k < len(CARS): K.col.append(('obb', x, y, L / 2, .86 if mdl != 'uaz' else 1.0, a))
    T = [dict(sp=s, var=v, x=x, y=y, z=hz(x, y) - .06, sc=sc, yaw=yw, out=k >= len(TREES)) for k, (x, y, s, sc, v, yw) in enumerate(TREES + TREES_OUT)] + [dict(sp='bush', var=i % 3, x=x, y=y, z=hz(x, y) - .05, sc=.8 + .5 * ((i * .37) % 1), yaw=i * 1.7, out=False) for i, (x, y) in enumerate(BUSHES)]
    for q in T:
        if not q['out']: K.col.append(('circle', (q['x'], q['y']), dict(linden=.2, birch=.16, rowan=.16, bush=.4)[q['sp']] * q['sc']))
    V = {}
    for sp, v in sorted({(q['sp'], q['var']) for q in T}): V[f'{sp}{v}'] = TR.grow(sp, v)
    fill = K.atlas.pack(); W = dict(meshes={m.name: m.done() for m in (K.solid, K.wall, K.glass, K.decal, K.glow, K.net)}, swings=[dict(mesh=s[0].done(), pivot=s[1], axis=s[2]) for s in K.swings], cars=cars, trees=T, wood=V, outer=O, far=FAR, wires=K.wires, col=K.col, lights=K.lights, vents=K.vents, marks=K.marks, paint=K.paint, planes=K.atlas.planes, names=dict(B._names))
    for p in W['planes']: p['F'] = dict(o=p['F'].o, n=p['F'].n, u=p['F'].u)
    Q = []
    for op in W['paint']: Q.append(tuple(dict(o=e.o, n=e.n, u=e.u) if isinstance(e, Frame) else (next(i for i, p in enumerate(W['planes']) if p is e) if isinstance(e, dict) and 'ppm' in e else e) for e in op))
    W['paint'] = Q; pickle.dump(W, open(BLD + 'world.pkl', 'wb'))
    print({k: (len(m['v']), len(m['i'])) for k, m in W['meshes'].items()}, 'fill %.2f' % fill, 'cars', len(cars), 'trees', len(T), 'outer', len(O['v']), len(O['i']), 'wood', {k: (0 if w is None else len(w['i']), len(r)) for k, (w, r) in V.items()}, round(time.time() - t, 1), 's')


if __name__ == '__main__': main()
