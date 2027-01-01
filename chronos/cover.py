"""Which frames look past the edge of their plates?  Adds the fewest extra plate times that close every gap.  -> extra times per scene"""
import json, math, sys, os, numpy as np, timeline as TL
SP = '/tmp/claude-0/s/776947858829/scratchpad'
gx, gy = np.meshgrid(np.linspace(-1, 1, 41), np.linspace(-1, 1, 23)); gx, gy = gx.ravel(), gy.ravel()
def rays(u, sc, m=1.0): p, R, f = TL.cam(sc, u); k = math.tan(f / 2) * m; return p, np.stack([gx * k, gy * k * 9 / 16, -np.ones_like(gx)], 1) @ np.asarray(R).T
def inside(p, D, sc, t, dist):
    q, R, f = TL.plate_cam(sc, t); k = math.tan(f / 2); X = (D * dist + (np.asarray(p) - np.asarray(q))) @ np.asarray(R); z = -X[:, 2]; return (z > 1e-3) & (np.abs(X[:, 0]) <= k * z * .997) & (np.abs(X[:, 1]) <= k * 9 / 16 * z * .997)
def holes(sc, T, us):
    out = []
    for u in us:
        i = int(np.clip(np.searchsorted(T, u) - 1, 0, len(T) - 2)); use = [i, i + 1] + [j for j in (i - 1, i + 2) if 0 <= j < len(T) and abs(T[j] - u) < 4]; p, D = rays(u, sc); far = np.zeros(len(D), bool); near = far.copy(); dn = np.where(D[:, 2] < -.02, 1.6 / np.maximum(-D[:, 2], .02), 300.)[:, None]
        for j in use: far |= inside(p, D, sc, T[j], 4000.); near |= inside(p, D, sc, T[j], np.minimum(dn, 300.))
        out.append(1 - (far & near).mean())
    return np.array(out)
if __name__ == '__main__':
    res = {}
    for sc in sys.argv[1:] or TL.ENV:
        T = TL.plate_times(sc); a, b = TL.SEGD[sc]; us = np.arange(-TL.PRE + .3, b - a + (TL.POST - .2 if sc != 'iceland' else 0), 1 / 8.); h = holes(sc, T, us); h0 = h.copy(); ex = []
        while h.max() > .0015 and len(ex) < 9:
            k = int(h.argmax()); bad = h > .0015; i0 = i1 = k
            while i0 > 0 and bad[i0 - 1]: i0 -= 1
            while i1 < len(us) - 1 and bad[i1 + 1]: i1 += 1
            c = [us[q] for q in range(i0, i1 + 1)][::max(1, (i1 - i0) // 6)] + [us[k]]; sc_ = [(holes(sc, sorted(T + [t]), us[i0:i1 + 1]).sum(), t) for t in c]; t = round(min(sc_)[1] * 24) / 24; ex.append(t); T = sorted(T + [t]); h = holes(sc, T, us)
        res[sc] = sorted(ex); print(f'{sc:9s} uncovered frames {100 * (h0 > .0015).mean():.0f}% (worst {100 * h0.max():.1f}% of the picture) -> +{len(ex)} plates {[round(x, 2) for x in sorted(ex)]} -> worst {100 * h.max():.2f}%', flush=True)
    old = json.load(open('extra.json')) if os.path.exists('extra.json') else {}; old.update(res); json.dump(old, open('extra.json', 'w'))
