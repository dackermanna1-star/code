"""Everything image-like that is not a wall panel. usage: textures.py SRC FONTS CUT.pkl OUT [job ...]
jobs: base detail floor models print gprops"""
import sys, os, glob, numpy as np, cv2, math, pickle
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import layout as L
from materials import LAYERS
SRC, FONTS, CUT, OUT = sys.argv[1:5]; os.environ["CUTOUTS"] = CUT
A = lambda p: f"{SRC}/acg/{p}"
def im(p, g=False):
    t = cv2.imread(p, cv2.IMREAD_UNCHANGED); t = (t >> 8).astype(np.uint8) if t.dtype == np.uint16 else t; t = t.astype(np.float32) / 255
    if t.ndim == 3: t = t[..., :3][..., ::-1]
    return t.mean(-1) if g and t.ndim == 3 else t if g or t.ndim == 3 else np.dstack([t]*3)
lin = lambda x: np.where(x <= .04045, x / 12.92, ((np.maximum(x, 0) + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1/2.4) - .055)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); rs = lambda t, w, h=None: cv2.resize(t, (w, h or w), interpolation=cv2.INTER_AREA if w < t.shape[1] else cv2.INTER_CUBIC)
save = lambda n, x: cv2.imwrite(f"{OUT}/{n}.png", (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)[..., ([2, 1, 0, 3] if x.shape[-1] == 4 else [2, 1, 0])], [cv2.IMWRITE_PNG_COMPRESSION, 1])
def noise(w, h, cell, rng, oct=4, wrap=False):
    o = np.zeros((h, w), np.float32); a, t = 1., 0.
    for _ in range(oct):
        gw, gh = max(2, int(w / cell)), max(2, int(h / cell)); g = rng.random((gh, gw)).astype(np.float32)
        if wrap: g = np.pad(g, 2, mode="wrap"); z = cv2.resize(g, (int(w * (gw + 4) / gw), int(h * (gh + 4) / gh)), interpolation=cv2.INTER_CUBIC); x0, y0 = int(2 * w / gw), int(2 * h / gh); z = z[y0:y0+h, x0:x0+w]
        else: z = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        o += a * z; t += a; a *= .55; cell /= 2
    return o / t
def h2n(h, s): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s; n = np.dstack([-gx, gy, np.ones_like(h)]); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
S = 1024
def base(_=0):
    from room import np as _n
    src = dict(plaster="PaintedPlaster015", mortar="Concrete044B", crumble="Plaster007", wood="Wood066", rustA="Rust003", rustB="Rust007", planks="Planks023B", stone="Concrete036", brushed="Metal009", galv="Metal046B", paper="Paper003", chips="PaintedMetal012", grit="Concrete049", card="Cardboard004", rustpaint="PaintedMetal013")
    gain = []; rng = np.random.default_rng(2)
    AVG = dict(planks=.09, rustA=.12, rustB=.10, galv=.5, stone=.8, paper=.9, wood=1., plaster=.55, mortar=.5, crumble=.45, star=.55, rustpaint=1., chips=1., card=.5, brushed=.8, grit=.75)
    for i, n in enumerate(LAYERS):
        if n == "star":    # eight-point star tile: hand-drawn geometry, printed, worn; one texture = one tile
            q = np.stack(np.meshgrid(np.linspace(-1, 1, S), np.linspace(-1, 1, S)), -1).astype(np.float32); r = np.hypot(q[..., 0], q[..., 1]); th = np.arctan2(q[..., 1], q[..., 0]); W = 1.6 / S
            def star(cx, cy, R1, R2, r0, inv=False):
                x, y = q[..., 0] - cx, q[..., 1] - cy; r = np.hypot(x, y) + 1e-6; t = np.arctan2(y, x); k = np.round(t / (math.pi/4)); d = t - k * math.pi/4; R = np.where(k.astype(int) % 2 == 0, R1, R2); a = np.abs(d); half = math.pi/8; rr = R * r0 / (r0 * np.cos(a) + (R - r0 * math.cos(half)) / math.sin(half) * np.sin(a)); inside = ss(W, -W, r - rr); return inside, (d > 0)
            m0, s0 = star(0, 0, 1.0, .62, .235); corner = np.zeros((S, S), np.float32); sc = np.zeros((S, S), bool)
            for cx in (-1, 1):
                for cy in (-1, 1): m1, s1 = star(cx, cy, .95, .60, .22); sc = np.where(m1 > corner, s1, sc); corner = np.maximum(corner, m1)
            bgc = np.array([.80, .77, .68]); g = noise(S, S, 90, rng, 5, True); c = np.ones((S, S, 3)) * bgc * (.86 + .22 * g)[..., None]
            dark = np.array([.030, .030, .032]); mid = np.array([.21, .20, .185])
            for m_, s_ in ((corner, sc), (m0, s0)): f = np.where(s_[..., None], dark, mid); c = c * (1 - m_[..., None]) + f * m_[..., None]
            wear = im(A("Scratches003/Opacity.jpg"), True); w = rs(wear, S); wo = ss(.5, .75, noise(S, S, 16, rng, 4, True) * .6 + noise(S, S, 200, rng, 2, True) * .5); c = c * (1 - .5 * (wo * .5)[..., None]) + bgc * .85 * (wo * .25)[..., None]; c = c * (1 - .4 * w[..., None]) + .5 * .4 * w[..., None]
            ro = .34 + .25 * wo + .2 * w; col = c; N = h2n(cv2.GaussianBlur(noise(S, S, 24, rng, 4, True), (0, 0), 2), 6); H = g
        else:
            d = src[n]; col = lin(rs(im(A(f"{d}/Color.jpg")), S)); ro = rs(im(A(f"{d}/Roughness.jpg"), True), S); N = rs(im(A(f"{d}/NormalGL.jpg")), S); H = rs(im(A(f"{d}/Displacement.jpg"), True), S)
        lum = col.mean(); col = col * AVG[n] / lum; p = float(np.quantile(col, .997)); gn = max(1., p); col = col / gn; gain.append(round(gn, 4)); H = (H - np.quantile(H, .01)) / (np.quantile(H, .99) - np.quantile(H, .01) + 1e-5)
        save(f"base_c_{i:02d}", np.dstack([srgb(np.clip(col, 0, 1)), ro])); save(f"base_n_{i:02d}", np.dstack([N[..., 0], N[..., 1], np.clip(H, 0, 1), ro]))
    import json; json.dump(gain, open(f"{OUT}/gain.json", "w")); return "base"
def uni(x):   # histogram flatten to 0..1, so shader thresholds mean coverage
    r = np.argsort(np.argsort(x.ravel()[::7])); return np.interp(x, np.sort(x.ravel()[::7]), np.linspace(0, 1, len(x.ravel()[::7]))).astype(np.float32)
def detail(_=0):
    rng = np.random.default_rng(4); n = 2048; W = lambda s: cv2.GaussianBlur(np.pad(rng.random((n, n)).astype(np.float32), 32, mode="wrap"), (0, 0), s)[32:-32, 32:-32]
    # spray droplets: discs with random size and strength, rank order = the density at which each spot is covered
    dr = np.zeros((n, n), np.float32)
    for r, k in ((1, 90000), (2, 26000), (3, 7000), (5, 1500)):
        P = rng.integers(0, n, (k, 2)); V = rng.random(k)
        for (x, y), v in zip(P, V): cv2.circle(dr, (int(x), int(y)), r, float(max(v, dr[y, x])), -1, cv2.LINE_AA)
    drop = uni(dr * .55 + .45 * (W(1.2) - .5) * 9 + .5); g = rs(im(A("SurfaceImperfections008/Opacity.jpg"), True), n); g2 = rs(im(A("SurfaceImperfections013/Opacity.jpg"), True), n); scr = np.maximum(rs(im(A("Scratches002/Opacity.jpg"), True), n), .8 * rs(im(A("Scratches005/Opacity.jpg"), True), n)); fp = np.maximum(rs(im(A("Fingerprints004/Opacity.jpg"), True), n), .7 * rs(im(A("Smear003/Opacity.jpg"), True), n) if os.path.exists(A("Smear003/Opacity.jpg")) else 0)
    save("det0", np.dstack([drop, uni(g * .7 + g2 * .5), scr, fp]))
    # micro relief: orange-peel glaze + pits; B chip field (uniform), A dust fibres
    h = W(26) * 26 + W(9) * 3.2; h = (h - h.mean()); pits = np.zeros((n, n), np.float32)
    for x, y in rng.integers(0, n, (5200, 2)): cv2.circle(pits, (int(x), int(y)), int(rng.integers(1, 4)), float(rng.uniform(.3, 1)), -1, cv2.LINE_AA)
    N = h2n(h * .55 - cv2.GaussianBlur(pits, (0, 0), .8) * .16, 2.4); chip = uni(rs(im(A("PaintedMetal012/Displacement.jpg"), True), n) * .8 + noise(n, n, 60, rng, 6, True) * .9 + noise(n, n, 300, rng, 2, True) * .5)
    fib = np.zeros((n, n), np.float32)
    for _ in range(1500):
        p = rng.uniform(0, n, 2); a = rng.uniform(0, 6.3); q = [p]; da = rng.normal(0, .05)
        for _ in range(int(rng.exponential(22)) + 6): a += da + rng.normal(0, .12); p = p + 4 * np.array([math.cos(a), math.sin(a)]); q.append(p)
        cv2.polylines(fib, [np.round(np.array(q) * 16).astype(np.int32)], False, float(rng.uniform(.4, 1)), 1, cv2.LINE_AA, 4)
    dust = np.clip(fib + (W(.9) > .60) * .7, 0, 1); save("det1", np.dstack([N[..., 0], N[..., 1], chip, dust])); return "detail"
def floor(_=0):
    rng = np.random.default_rng(6); W, H = 4096, 4096; kx, ky = W / L.RX, H / L.RY; x = (np.arange(W) + .5)[None] / kx; y = (H - np.arange(H) - .5)[:, None] / ky   # row 0 = far wall
    def ti(p, m, s=1.):
        t = im(A(p), True); a, b = max(8, int(m * kx)), max(8, int(m * ky)); t = rs(t, a, b); ox, oy = rng.integers(a), rng.integers(b); return t[(np.arange(H)[:, None] + oy) % b, (np.arange(W)[None] + ox) % a] * s
    n1, n2, n3 = noise(W, H, 700, rng, 6), noise(W, H, 160, rng, 6), noise(W, H, 40, rng, 5); s8, s1, s17, s20 = ti("SurfaceImperfections008/Opacity.jpg", 1.7), ti("SurfaceImperfections001/Opacity.jpg", 1.1), ti("SurfaceImperfections017/Opacity.jpg", 1.4), ti("SurfaceImperfections020/Opacity.jpg", 1.9)
    wall = np.minimum.reduce([x * np.ones_like(y), L.RX - x * np.ones_like(y), y * np.ones_like(x), L.RY - y * np.ones_like(x)]); d = np.full((H, W), 9., np.float32); d = np.minimum(d, wall)
    st = (x > L.SX) & (y > 2.0); d = np.minimum(d, np.abs(x - L.SX) + 9 * ((y < 2.0) * np.ones_like(x)))
    for a, b in L.STALLS:
        for q in (a, b): d = np.minimum(d, np.abs(y - q) + 9 * (x < L.SX))
    # dirt gathers where nobody walks: edges, under the counter, behind the pans; paths are polished grey
    path = np.zeros((H, W), np.float32)
    for P, w in (([(1.2, .2), (1.5, 1.4), (1.35, 3.), (1.3, 4.9)], .34), ([(1.5, 1.4), (2.6, 1.2), (3.7, 1.0)], .3), ([(1.6, 2.0), (2.6, 2.7), (3.9, 2.7)], .26), ([(1.6, 2.9), (2.7, 3.9), (3.9, 3.86)], .26), ([(2.2, 4.), (2.9, 5.0), (3.8, 5.0)], .2)):
        q = np.array(P); m = np.zeros((H//8, W//8), np.uint8); cv2.polylines(m, [np.round(np.c_[q[:, 0] * kx, H - q[:, 1] * ky] / 8).astype(np.int32)], False, 255, max(1, int(w * kx / 8))); path = np.maximum(path, cv2.resize(cv2.GaussianBlur(m, (0, 0), 16).astype(np.float32) / 255, (W, H)))
    R = (.20 + .55 * ss(.4, .66, n1)) * (.35 + .8 * s8) + np.exp(-d / .055) * (.45 + .55 * n2) + np.exp(-d / .28) * .38 * (.4 + n2) + .35 * ss(.52, .7, n2) * s1; R *= 1 - .45 * path; R += .22 * path * ss(.3, .8, s17) + ss(.80, .35, x) * ss(.5, .95, y) * (.22 + .35 * n2) + st * (.12 + .22 * ss(.45, .65, n1)) + .10
    G = .10 + .35 * ss(.5, .72, noise(W, H, 420, rng, 5)) * (.4 + .7 * s20)
    def blob(cx, cy, rx, ry, k=.9, nz=n2): return np.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) + (nz - .5) * k
    B = .46 - .16 * ss(.5, .8, n1) + .10 * path * (s17 - .4)
    # urine halo round each pan and under each urinal: dried rings, sticky middle
    for cx, cy, rx, ry, s in [(4.02, 2.62, .36, .34, 1.), (4.0, 3.84, .34, .30, .8), (4.05, 5.05, .46, .44, 1.3)] + [(4.30, u, .30, .24, 1.1) for u in L.URINAL_Y]:
        q = blob(cx, cy, rx, ry, .8); m = ss(1.15, .55, q); G += s * (.45 * m * (.5 + .6 * n2) + .55 * np.exp(-((q - .98) / .05) ** 2) + .3 * np.exp(-((q - .72) / .035) ** 2)); R += .20 * s * m * n3; B += .12 * m * ss(.5, .7, n3)
    # standing water: under the leaking trap, by the drain, urinal gutter, S3 flood
    wet = np.zeros((H, W), np.float32)
    for cx, cy, rx, ry in [(.62, 3.58, .52, .42), (1.02, 3.30, .36, .26), (2.02, 2.05, .34, .24), (4.36, 1.02, .22, .62), (3.72, 1.5, .24, .18), (4.0, 4.95, .52, .40), (3.0, 4.72, .30, .22), (4.36, 3.02, .13, .10)]: wet = np.maximum(wet, ss(1.02, .93, blob(cx, cy, rx, ry, 1.0, n2 * .7 + n1 * .3)))
    halo = cv2.GaussianBlur(wet, (0, 0), 30); B = np.clip(B + .10 * halo, 0, .72) * (1 - wet) + wet; R += .22 * halo * (1 - wet) * n3 + wet * .16 + .4 * np.clip(cv2.GaussianBlur(wet, (0, 0), 5) - wet, 0, 1) * (1 - wet); G += .14 * wet
    # what came over the lip of the third pan, thick near the foot and thin where it ran for the door
    sew = np.maximum(ss(1.05, .80, blob(3.98, 5.04, .40, .27, 1.1, n2 * .6 + n3 * .4)), .8 * ss(1.05, .8, blob(3.52, 4.93, .30, .11, 1.2, n2))); rim_ = np.clip(cv2.GaussianBlur(sew, (0, 0), 7) - sew, 0, 1) * 2; G += .85 * sew + .9 * rim_; R += sew * (.28 + .45 * ss(.45, .7, n3)) + .5 * rim_; B = np.maximum(B * (1 - .3 * sew), sew * (.93 - .35 * ss(.5, .75, n2)))
    # shoe prints tracked out of the wet and dirt
    def sole(l=False):
        w, h = 108, 296; m = np.zeros((h, w), np.float32); cv2.ellipse(m, (54, 96), (46, 92), 0, 0, 360, 1, -1, cv2.LINE_AA); cv2.ellipse(m, (52, 240), (35, 50), 0, 0, 360, 1, -1, cv2.LINE_AA); g = np.zeros_like(m)
        for i in range(-40, h, 15): cv2.polylines(g, [np.array([(0, i + 22), (27, i), (54, i + 22), (81, i), (108, i + 22)], np.int32)], False, 1., 8, cv2.LINE_AA)
        cv2.ellipse(g, (54, 96), (17, 22), 0, 0, 360, 0, -1); m = m * g; return m[:, ::-1] if l else m
    def prints(P, s0, ch, fade=.90, wt=0.):
        P = np.array(P); seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = .1; i = 0; s = s0
        while t < seg[-1]:
            j = min(np.searchsorted(seg, t), len(P) - 1); a, b = P[j-1], P[j]; f = (t - seg[j-1]) / (seg[j] - seg[j-1]); c = a + (b - a) * f; dr = (b - a) / np.linalg.norm(b - a); c = c + np.array([-dr[1], dr[0]]) * (.075 if i % 2 else -.075) + rng.normal(0, .02, 2); ang = math.atan2(dr[1], dr[0]) + rng.normal(0, .1) + (.1 if i % 2 else -.1); m = sole(i % 2); u = m.shape; k = .285 / 296
            M = np.float32([[math.sin(ang) * k * kx, -math.cos(ang) * k * -kx * -1, 0], [0, 0, 0]]); ux, uy = np.array([math.sin(ang), -math.cos(ang)]), np.array([math.cos(ang), math.sin(ang)]); c0 = c + uy * .1425 - ux * 54 * k; f_ = lambda q: ((q[0]) * kx, H - q[1] * ky); T = cv2.getAffineTransform(np.float32([[0, 0], [108, 0], [0, 296]]), np.float32([f_(c0), f_(c0 + ux * 108 * k), f_(c0 - uy * .285)])); X = np.float32([f_(c0), f_(c0 + ux * 108 * k), f_(c0 - uy * .285), f_(c0 + ux * 108 * k - uy * .285)]); x0, y0 = np.maximum(X.min(0).astype(int) - 3, 0); x1, y1 = np.minimum(X.max(0).astype(int) + 3, [W, H])
            if x1 > x0 and y1 > y0: T[:, 2] -= [x0, y0]; z = cv2.warpAffine(m, T, (int(x1 - x0), int(y1 - y0)), flags=cv2.INTER_LINEAR); sl = (slice(y0, y1), slice(x0, x1)); z = z * ss(.32, .62, n3[sl] * .6 + n2[sl] * .5) * s; ch[sl] += z
            t += .37 + rng.normal(0, .03); i += 1; s *= fade
    prints([(1.0, 3.4), (1.5, 2.6), (1.45, 1.4), (1.2, .3)], .75, R); prints([(3.7, 2.7), (2.7, 2.6), (1.8, 2.0), (1.3, 1.0), (1.2, .2)], .65, R); prints([(4.1, 1.1), (3.0, 1.2), (2.0, 1.7), (1.4, 2.6), (1.2, 4.6)], .6, R, .93); prints([(3.9, 4.95), (3.0, 4.95), (2.2, 4.2), (1.5, 3.2)], .8, R, .9); prints([(2.0, 2.1), (1.5, 1.2), (1.15, .25)], .5, B, .8)
    # spat gum, burns, paint drips
    P = np.zeros((H, W), np.float32)
    for _ in range(150): cx, cy, r = rng.uniform(.6, 4.6), rng.uniform(.1, 5.5), rng.uniform(.004, .013); cv2.ellipse(P, (int(cx * kx), int(H - cy * ky)), (int(r * kx), int(r * ky * rng.uniform(.7, 1.1))), rng.uniform(0, 180), 0, 360, float(rng.uniform(.6, .95)), -1, cv2.LINE_AA)
    for _ in range(420): cx, cy, r = rng.uniform(.1, 4.6), rng.uniform(.05, 5.5), rng.exponential(.0016) + .0006; cv2.circle(P, (int(cx * kx), int(H - cy * ky)), max(1, int(r * kx)), float(rng.uniform(.5, 1)), -1, cv2.LINE_AA)
    import walls_helper as wh
    for nm, cx, cy, s, ro in (("ego", 1.75, 1.2, .55, .4), ("koser", 2.45, 4.35, .5, -.7), ("bsy", 1.0, 5.0, .4, 1.8), ("hobo", 3.55, .35, .4, .1)): wh.stamp(P, nm, cx * kx, H - cy * ky, s * kx, ro, .55 * ss(.35, .6, n2))
    P *= 1 - .75 * path * ss(.35, .6, n3); save("floor", np.dstack([R, G, B, P])); return "floor"
def models(_=0):
    from props_tex import TEX
    for i, n in enumerate(TEX[:11]):
        g = lambda k: (glob.glob(f"{SRC}/ph/{n}/textures/*{k}*.jpg") + glob.glob(f"{SRC}/ph/{n}/textures/*{k}*.png") + [None])[0]; d, a, nr = g("diff"), g("arm"), g("nor_gl"); r_, m_ = g("rough"), g("metal"); c = rs(im(d), S)
        if a: q = rs(im(a), S); ro, me = q[..., 1], q[..., 2]
        else: ro = rs(im(r_, True), S) if r_ else np.full((S, S), .5); me = rs(im(m_, True), S) if m_ else np.zeros((S, S))
        nn = rs(im(nr), S) if nr else np.full((S, S, 3), .5); save(f"tex_c_{i:02d}", np.dstack([c, me])); save(f"tex_n_{i:02d}", np.dstack([nn[..., 0], nn[..., 1], ro, me]))
    return "models"
def printed(_=0):
    import printed as pr; pr.run(FONTS, CUT, OUT); return "print"
def gprops(_=0):
    import walls_helper as wh; wh.props_atlas(OUT); return "gprops"
JOBS = dict(base=base, detail=detail, floor=floor, models=models, print=printed, gprops=gprops)
def go(j): return JOBS[j]()
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with Pool(3) as p:
        for r in p.imap_unordered(go, sys.argv[5:] or list(JOBS)): print(r, flush=True)
