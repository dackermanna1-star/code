"""small uses of the real-tag cutouts outside the wall panels"""
import os, sys, pickle, math, numpy as np, cv2
_R = None
def cuts():
    global _R
    if _R is None: _R = {r["name"]: r for r in pickle.load(open(os.environ["CUTOUTS"], "rb"))}
    return _R
def stamp(ch, name, cx, cy, h, ro, op):
    """single-channel stamp centred at (cx, cy)"""
    a = cuts()[name]["a"].astype(np.float32) / 255; k = h / a.shape[0]; a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); n = int(math.hypot(*a.shape)) + 4; M = cv2.getRotationMatrix2D((a.shape[1]/2, a.shape[0]/2), math.degrees(ro), 1); M[:, 2] += [n/2 - a.shape[1]/2, n/2 - a.shape[0]/2]; a = cv2.warpAffine(a, M, (n, n)); x, y = int(cx - n/2), int(cy - n/2); H, W = ch.shape; x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + n), min(H, y + n); sl = (slice(y0, y1), slice(x0, x1)); o = op[sl] if np.ndim(op) else op; ch[sl] = np.maximum(ch[sl], a[y0-y:y1-y, x0-x:x1-x] * o)
def paste(rgb, al, name, x, y, h, col=None, ro=0., op=1., wmax=None):
    """RGBA paste into a cell; (x, y) = centre in px"""
    r = cuts()[name]; a = r["a"].astype(np.float32) / 255; k = h / a.shape[0]
    if wmax: k = min(k, wmax / a.shape[1])
    a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); c = (cv2.resize(r["rgb"], (a.shape[1], a.shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255) if col is None else np.ones(a.shape + (3,), np.float32) * np.array(col, np.float32); n = int(math.hypot(*a.shape)) + 4; M = cv2.getRotationMatrix2D((a.shape[1]/2, a.shape[0]/2), math.degrees(ro), 1); M[:, 2] += [n/2 - a.shape[1]/2, n/2 - a.shape[0]/2]; a = cv2.warpAffine(a, M, (n, n)) * op; c = cv2.warpAffine(c, M, (n, n), borderMode=cv2.BORDER_REPLICATE); X, Y = int(x - n/2), int(y - n/2); H, W = al.shape; x0, y0, x1, y1 = max(0, X), max(0, Y), min(W, X + n), min(H, Y + n)
    if x1 <= x0 or y1 <= y0: return
    sl = (slice(y0, y1), slice(x0, x1)); a, c = a[y0-Y:y1-Y, x0-X:x1-X], c[y0-Y:y1-Y, x0-X:x1-X]; A = al[sl]; na = a + A * (1 - a); t = np.where(na > 1e-4, a / np.maximum(na, 1e-4), 0)[..., None]; rgb[sl] = rgb[sl] * (1 - t) + c * t; al[sl] = na
def props_atlas(OUT):
    """4 x 4 cells: tags on cisterns, lid, dispensers, urinals, dryer, towel cabinet, bin"""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from graffiti import Canvas, word, smooth
    rng = np.random.default_rng(12); n = 640; At = np.zeros((4 * n, 4 * n, 4), np.float32); K, B, G, T, R, W, P, Y = (.05, .05, .06), (.05, .16, .5), (.08, .32, .16), (.03, .36, .32), (.6, .07, .06), (.88, .88, .85), (.75, .28, .5), (.82, .72, .12)
    def cell(i, items, hand=None):
        rgb, al = np.full((n, n, 3), .1, np.float32), np.zeros((n, n), np.float32)
        for nm, x, y, h, col, ro in items: paste(rgb, al, nm, x * n, y * n, h * n, col, ro, float(rng.uniform(.8, 1)), .95 * n)
        if hand:
            c = Canvas(1, 1, n, rng); hand(c); a, cc = c.a, np.sqrt(np.maximum(c.rgb, 0)); t = a[..., None]; rgb = rgb * (1 - t) + cc * t; al = np.maximum(al, a)
        m = (al > .02).astype(np.float32); acc = rgb * m[..., None]; w = m.copy()
        for s in (2, 8, 30): b, q = cv2.GaussianBlur(acc, (0, 0), s), cv2.GaussianBlur(w, (0, 0), s); f = (w < .5) & (q > 1e-4); acc[f] = b[f] / q[f][:, None]; w[f] = 1
        r, q = i // 4, i % 4; At[r*n:(r+1)*n, q*n:(q+1)*n] = np.dstack([acc, al])
    k = (.012, .012, .014)
    def abyse(c): c.tag("ABYSE", .10, .40, .24, k, "chisel", .030, ("under",), drip=.5, gap=-.02, wild=.09, stretch=(.62, 1.2), slant=.2)
    def lid(c):      # the staring eye with lashes, then a one-line scrawl underneath
        arc = lambda a0, a1, rx, ry, cx, cy: smooth([(cx + rx * math.cos(a), cy + ry * math.sin(a)) for a in np.linspace(a0, a1, 9)]); S = [arc(math.pi * .97, math.pi * .03, .33, .13, .5, .72), arc(math.pi * 1.04, math.pi * 1.96, .32, .10, .5, .72)] + [np.array([(.5 + .33 * math.cos(a), .73 + .14 * math.sin(a)), (.5 + .43 * math.cos(a) , .75 + .25 * math.sin(a))]) for a in np.linspace(.45, math.pi - .45, 6)]
        c.stroke(S, 0, 0, 1, k, "mop", .019, 1, .2); c.stroke([arc(0, 6.4, .065, .062, .5, .72)], 0, 0, 1, k, "mop", .045, 1, .3)
        c.stroke([smooth([(.24, .52), (.27, .44), (.40, .50), (.55, .56), (.60, .50), (.45, .46), (.38, .42)]), smooth([(.26, .36), (.30, .26), (.40, .36), (.44, .24), (.52, .36), (.62, .40), (.55, .30), (.66, .24), (.74, .40), (.68, .42), (.70, .30), (.82, .36)]), smooth([(.30, .22), (.55, .20), (.62, .16)])], 0, 0, 1, (.05, .045, .05), "chisel", .017, .9, .3)
    cell(0, [("oyc", .82, .3, .3, K, .1), ("wtag", .3, .2, .16, K, 0), ("guak", .25, .82, .2, (.2, .2, .2), .1), ("beware", .72, .84, .12, B, -.05)], abyse); cell(1, [("titaf", .5, .93, .08, K, 0)], lid)
    cell(2, [("skull", .5, .42, .62, T, 1.5), ("saz", .3, .5, .5, P, 1.3), ("lunats", .72, .45, .42, T, .2), ("heart", .55, .7, .24, R, .05), ("cts", .14, .4, .3, K, .2), ("sig2", .85, .75, .3, K, .3), ("fba", .28, .25, .16, Y, -.1), ("chez", .6, .16, .18, W, .05)])
    cell(3, [("pasig", .3, .35, .34, K, .2), ("funky", .7, .62, .3, K, -.2), ("beware", .4, .8, .12, B, .1), ("cts", .75, .25, .2, R, .2)]); cell(4, [("ego", .45, .3, .3, K, .05), ("raver", .6, .66, .3, K, -.1)]); cell(5, [("sho", .5, .5, .4, K, 0)])
    cell(6, [("tusk", .5, .4, .34, K, .06), ("shc", .45, .72, .2, B, 0)]); cell(7, [("guak", .5, .5, .5, K, .1)]); cell(8, [("koser", .35, .42, .5, K, .1), ("askew", .8, .5, .6, K, 0), ("chez", .3, .82, .22, B, 0)]); cell(9, [("hobo", .5, .3, .3, K, .04), ("oyc", .4, .62, .3, K, -.1), ("lunats", .75, .6, .4, R, .1), ("beaut", .45, .85, .24, K, .02)])
    cell(10, [("kaos", .5, .45, .62, W, .05), ("sig1", .5, .78, .3, W, .1)]); cell(11, [("raver", .5, .5, .6, K, 0)]); cell(12, [("ego", .5, .5, .5, B, 0)]); cell(13, [("reik", .5, .5, .4, K, 0)]); cell(14, [("subma", .5, .5, .5, K, 0)]); cell(15, [("once", .5, .5, .4, K, 0)])
    cv2.imwrite(f"{OUT}/gprops.png", (np.clip(cv2.resize(At, (2048, 2048), interpolation=cv2.INTER_AREA)[..., [2, 1, 0, 3]], 0, 1) * 255).astype(np.uint8))
