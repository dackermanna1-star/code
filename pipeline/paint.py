"""Weathering for every wall plane: panel-to-panel tone, repaint patches, run-off, rust, damp, splash zone. 0.5 = untouched."""
import os, pickle, numpy as np, cv2
BLD = os.environ.get('BUILD', '/tmp/claude-0/s/219663119348/scratchpad/build') + '/'
r = np.random.default_rng(11)


def nz(h, w, cy, cx, k=None):
    g = r.standard_normal((int(h / cy) + 4, int(w / cx) + 4)).astype(np.float32); a = cv2.resize(g, None, fx=max(cx, 1), fy=max(cy, 1), interpolation=cv2.INTER_CUBIC); oy, ox = r.integers(0, max(1, a.shape[0] - h)), r.integers(0, max(1, a.shape[1] - w)); return a[oy:oy + h, ox:ox + w]


def main():
    W = pickle.load(open(BLD + 'world.pkl', 'rb')); N = 2048; A = np.full((N, N, 3), .5, np.float32); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    ops = W['paint']; same = lambda F, p: np.allclose(F['n'], p['F']['n']) and abs(np.dot(np.asarray(F['o']) - p['F']['o'], p['F']['n'])) < .12
    for k, p in enumerate(W['planes']):
        h, w, pm = p['h'], p['w'], p['ppm']; s = (np.arange(w) + .5) / pm + p['s0']; z = (np.arange(h) + .5) / pm + p['z0']; S, Z = np.meshgrid(s, z); m = np.ones((h, w, 3), np.float32); top = p['z1']
        m *= (1 + .035 * nz(h, w, 90, 90) + .03 * nz(h, w, 22, 22) + .02 * nz(h, w, 5, 5))[..., None]
        for op in ops:
            if op[0] == 'panels' and op[2] == k:
                F, _, E, Zs, q = op[1:]
                for i in range(len(E) - 1):
                    for j in range(-1, len(Zs)):
                        a, b = E[i], E[i + 1]; c, d = (p['z0'] if j < 0 else Zs[j]), (top if j == len(Zs) - 1 else Zs[j + 1]); u = (S >= a) & (S < b) & (Z >= c) & (Z < d)
                        if not u.any(): continue
                        v = 1 + np.clip(r.normal(0, q['var'] * .62), -.11, .11); t = r.normal(0, .010) * np.array([1, .1, -1.1]); m[u] *= v * (1 + t)
                        # grime collects towards the lower edge and the joints of each slab
                        e = np.minimum(np.minimum(S[u] - a, b - S[u]), np.minimum(Z[u] - c, d - Z[u])); m[u] *= (1 - .10 * np.exp(-e / .12) * r.uniform(.3, 1.3))[:, None]
                        if r.random() < q['patch']:                              # somebody filled, primed and never matched the colour
                            x0, x1 = sorted(r.uniform(a, b, 2)); y0, y1 = sorted(r.uniform(c, d, 2)); ww = ss(-.02, .03, np.minimum(np.minimum(S - x0, x1 - S), np.minimum(Z - y0, y1 - Z)) + .03 * nz(h, w, 9, 9)); col = np.array([[1.16, 1.15, 1.12], [.86, .86, .88], [1.10, 1.06, .98], [.95, 1.0, 1.04]][r.integers(0, 4)], np.float32); m *= 1 + (col - 1) * ww[..., None]
        run = np.clip(.5 + .5 * nz(h, w, 130, 3.2) + .35 * nz(h, w, 300, 1.6), 0, 2)      # vertical streak field
        m *= (1 - .17 * np.exp(-(top - Z) / 1.3) * run - .05 * run * np.exp(-(top - Z) / 5))[..., None]
        for (a, b, c, d) in p.get('holes', []):
            if d - c > 2.4 or c < .7: continue
            y = c - Z; q = (y > 0) * np.exp(-y / .75); edge = np.exp(-((S - a + .02) / .07) ** 2) + np.exp(-((S - b - .02) / .07) ** 2); ins = ss(a - .1, a + .05, S) * (1 - ss(b - .05, b + .1, S)); st = r.uniform(.3, 1.2); m *= (1 - np.clip(st * q * (.26 * edge + .15 * ins * run), 0, .6))[..., None]
            m *= (1 - .10 * np.exp(-np.clip(np.maximum(np.maximum(a - S, S - b), np.maximum(c - Z, Z - d)), 0, 9) / .06))[..., None]
        for op in ops:
            if op[0] in ('stain', 'under') and same(op[1], p):
                o = float(np.dot(np.asarray(op[1]['o']) - p['F']['o'], p['F']['u']))
                if op[0] == 'stain': x, zz, wd, ln = op[2] + o, op[3] + op[1]['o'][2] - p['F']['o'][2], op[4], op[5]; y = zz - Z; q = np.exp(-((S - x) / wd) ** 2) * (y > 0) * np.exp(-np.clip(y, 0, 99) / ln * 1.6) * np.clip(run, 0, 1.4); m *= 1 - np.stack([.18 * q, .34 * q, .48 * q], -1)
                else: a, b, zz, ln = op[2] + o, op[3] + o, op[4] + op[1]['o'][2] - p['F']['o'][2], op[5]; y = zz - Z; q = ss(a - .15, a + .1, S) * (1 - ss(b - .1, b + .15, S)) * (y > 0) * np.exp(-np.clip(y, 0, 99) / ln * 1.5); m *= (1 - .24 * q * np.clip(run, .2, 1.5))[..., None]
        g = Z - .35 * np.clip(nz(h, w, 30, 30) * .4 + nz(h, w, 8, 8) * .2, -1, 1); q = 1 - ss(.15, 1.25, g); m *= (1 - .36 * q)[..., None] * (1 - q[..., None] * np.array([0, .03, .07])); salt = np.exp(-((g - .62) / .12) ** 2) * np.clip(nz(h, w, 12, 12) * .5 + .4, 0, 1); m = m + (.30 * salt)[..., None]
        fr = (1 - ss(.05, .42, Z + .14 * nz(h, w, 10, 10))) * .8; m = m * (1 - fr[..., None]) + np.array([1.75, 1.78, 1.84]) * fr[..., None]      # rime and thrown snow at the foot of the wall
        p0 = 4; y, x = p['y'], p['x']; A[y - p0:y + h + p0, x - p0:x + w + p0] = np.pad(np.clip(m * .5, .03, 1), ((p0, p0), (p0, p0), (0, 0)), 'edge')
    os.makedirs('/home/user/code/assets/map', exist_ok=True); cv2.imwrite('/home/user/code/assets/map/wallpaint.jpg', (A[..., ::-1] * 255).astype(np.uint8), [1, 90]); print('ok', A.mean())


if __name__ == '__main__': main()
