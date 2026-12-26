"""Puts the short together: fills in the frames between the path-traced ones, then weather, sky, colour, lettering and captions.
usage: movie.py --a T0 --b T1 [--workers 4] [--chunk 60]     writes numbered chunks to build/baychimo/v_1920p30 and joins them
       movie.py --stills OUT.jpg T [T ...]                    a contact sheet
       movie.py --cover OUT.png                               the opening picture with its title, no caption"""
import os, sys, math, json, time, glob, argparse, subprocess, functools, multiprocessing as mp
os.environ.setdefault('FILM', 'baychimo'); sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src')); import film; from timeline import T; import narration as NR
import numpy as np, cv2, skia; import look as L; from look import *
s, e, w = T.s, T.e, T.w; FPS = 30; KD = D + '/keys/'; DUR = T.dur
sm = lambda t, a, b: float(st(np.float64(t), a, b)); lin = lambda t, a, b: float(clamp((t - a) / (b - a))); outq = lambda x: 1 - (1 - min(1, max(0, x))) ** 3
# ------------------------------------------------------- frames between frames
@functools.lru_cache(5)
def key(shot, k):
    z = np.load(f'{KD}{shot}/{k:03d}.npz'); a = np.maximum(z['rgba'].astype(np.float32), 0); d = z['z'].astype(np.float32)
    if a.shape[1] != W: hh = round(a.shape[0] * W / a.shape[1]); a = cv2.resize(a, (W, hh), interpolation=cv2.INTER_CUBIC if a.shape[1] < W else cv2.INTER_AREA); d = cv2.resize(d, (W, hh), interpolation=cv2.INTER_NEAREST)
    if shot in ('hook', 'ghost', 'drift'):                                           # tiny sun glints on wet ice would flicker as the camera moves
        l = a[..., :3].max(-1); m = cv2.resize(cv2.medianBlur(cv2.resize(l, (W // 4, a.shape[0] // 4), interpolation=cv2.INTER_AREA), 5), (W, a.shape[0])); a[..., :3] *= np.minimum(1, np.maximum(m * 1.8, .26) / np.maximum(l, 1e-4))[..., None]
    mixed = (cv2.erode(d, np.ones((5, 5))) < d * .94 - .08).astype(np.float32)      # pixels behind an edge that carry some of the colour in front of it
    return dict(mixed=mixed, c=np.maximum(a, 0), z=d, view=z['view'], proj=z['proj'], cam=z['cam'])
@functools.lru_cache(16)
def nkeys(shot): return len([f for f in glob.glob(f'{KD}{shot}/???.npz')])
def rays(h, P): x, y = np.meshgrid((np.arange(W, dtype=np.float32) + .5) / W * 2 - 1, 1 - (np.arange(h, dtype=np.float32) + .5) / h * 2); return (x + P[0, 2]) / P[0, 0], (y + P[1, 2]) / P[1, 1]
def splat(k, cam, proj):
    """How far away everything in this picture is when seen from another camera; 0 where the picture has nothing to say"""
    h = k['z'].shape[0]; z = k['z']; rx, ry = rays(h, k['proj']); M = np.linalg.inv(cam) @ k['cam']; q = [M[i, 0] * rx * z + M[i, 1] * ry * z - M[i, 2] * z + M[i, 3] for i in range(3)]; zn = -q[2]; X = ((q[0] / zn * proj[0, 0] - proj[0, 2]) * .5 + .5) * W - .5; Y = (.5 - (q[1] / zn * proj[1, 1] - proj[1, 2]) * .5) * h - .5
    ok = (zn > .02) & (X > -1) & (X < W) & (Y > -1) & (Y < h); o = np.argsort(-zn[ok], kind='stable'); xi, yi, zz = X[ok][o], Y[ok][o], zn[ok][o]; D2 = np.zeros((h, W), np.float32)
    for dx, dy in ((0, 0), (1, 0), (0, 1), (1, 1)): a, b = np.clip(np.floor(xi).astype(np.int32) + dx, 0, W - 1), np.clip(np.floor(yi).astype(np.int32) + dy, 0, h - 1); t_ = np.zeros((h, W), np.float32); t_[b, a] = zz; D2 = np.where((D2 == 0) | ((t_ > 0) & (t_ < D2)), t_, D2)
    for n in (3, 5, 9):                                     # close-up things spread out as they come nearer; join them up again, but never across an edge
        v = (D2 > 0).astype(np.float32); b = cv2.blur(v, (n, n)); K = np.ones((n, n), np.uint8); hi = cv2.dilate(D2, K); lo = cv2.erode(np.where(D2 > 0, D2, 1e9).astype(np.float32), K); D2 = np.where((D2 == 0) & (b > .30) & (hi < lo * 1.12 + .1), cv2.blur(D2, (n, n)) / np.maximum(b, 1e-3), D2)
    return D2
def fill(d):
    """Closes the last gaps in a depth picture from what lies around them, farther things first"""
    if (d > 0).all(): return d
    if min(d.shape) < 4: return np.where(d > 0, d, d.max())
    h, w = d.shape; H2, W2 = (h + 1) // 2, (w + 1) // 2; e_ = np.zeros((H2 * 2, W2 * 2), np.float32); e_[:h, :w] = d; q = e_.reshape(H2, 2, W2, 2); n = (q > 0).sum((1, 3)); low = q.sum((1, 3)) / np.maximum(n, 1); return np.where(d > 0, d, cv2.resize(fill(low.astype(np.float32)), (W2 * 2, H2 * 2), interpolation=cv2.INTER_LINEAR)[:h, :w])
def behind(d):
    """What an edge uncovers as it moves aside lies as far away as the farther side"""
    for n in (3, 7, 15, 31, 63):
        if (d > 0).all(): break
        d = np.where(d > 0, d, cv2.dilate(d, np.ones((n, n), np.uint8)))
    return fill(d)
def look_up(k, cam, proj, D2):
    h = k['z'].shape[0]; z = k['z']; nx, ny = rays(h, proj); M = np.linalg.inv(k['cam']) @ cam; q = [M[i, 0] * nx * D2 + M[i, 1] * ny * D2 - M[i, 2] * D2 + M[i, 3] for i in range(3)]; zo = np.maximum(-q[2], 1e-3); P = k['proj']; mx = (((q[0] / zo * P[0, 0] - P[0, 2]) * .5 + .5) * W - .5).astype(np.float32); my = ((.5 - (q[1] / zo * P[1, 1] - P[1, 2]) * .5) * h - .5).astype(np.float32); out = np.maximum(np.maximum(-mx, mx - W + 1), np.maximum(-my, my - h + 1))
    c = cv2.remap(k['c'], mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); zc = cv2.remap(z, mx, my, cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE); miss = ((np.abs(zc - zo) > .06 * zo + .15) | (out > 0)).astype(np.float32); gone_ = miss > .5; miss = np.maximum(miss, .97 * cv2.remap(k['mixed'], mx, my, cv2.INTER_LINEAR)); return np.maximum(c, 0), cv2.GaussianBlur(miss, (0, 0), .7), clamp(1 + out / 160).astype(np.float32), gone_      # last: 1 at this picture's border and beyond, 0 well inside
def patch(c, none, d):
    """Strips that neither picture ever saw take on the colours just behind them"""
    none = cv2.morphologyEx((none & (d < 30)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))        # wide strips close by only: wires and rails keep what they have
    if not none.any(): return c
    none = cv2.dilate(none, np.ones((5, 5), np.uint8)) > 0; ys, xs = np.where(none); y0, y1, x0, x1 = max(ys.min() - 90, 0), ys.max() + 91, max(xs.min() - 90, 0), xs.max() + 91; s_ = np.s_[y0:y1, x0:x1]; C, N, Z = c[s_][..., :3], none[s_], np.minimum(d[s_], 2000); far = cv2.dilate(np.where(N, 0, Z).astype(np.float32), np.ones((41, 41), np.uint8)); wt = (~N).astype(np.float32) * np.exp(-6 * np.maximum(cv2.blur(far, (15, 15)) / np.maximum(Z, .1) - 1, 0)); o = np.zeros_like(C); got = np.zeros(N.shape, np.float32)
    for sg in (2, 5, 12, 30): v = cv2.GaussianBlur(wt, (0, 0), sg); q = cv2.GaussianBlur(C * wt[..., None], (0, 0), sg) / np.maximum(v, 1e-6)[..., None]; k = (clamp(v / .08) * (1 - got))[..., None]; o += q * k; got += k[..., 0]
    o += q * (1 - got)[..., None]; m = cv2.GaussianBlur(N.astype(np.float32), (0, 0), .8)[..., None]; c = c.copy(); c[s_][..., :3] = C * (1 - m) + o * m; return c
def slerp(A, B, u):
    from scipy.spatial.transform import Rotation as R, Slerp; o = np.eye(4); o[:3, 3] = A[:3, 3] * (1 - u) + B[:3, 3] * u; o[:3, :3] = Slerp([0, 1], R.from_matrix([A[:3, :3], B[:3, :3]]))(u).as_matrix(); return o
def view(shot, u):
    """The scene at u (0 to 1) along the camera path"""
    n = nkeys(shot); p = min(max(u, 0), 1) * (n - 1); i = min(int(p), n - 2); f = p - i; A = key(shot, i)
    if f < 1e-4: return A['c'].copy(), A['z'], A
    if f > .9999: B = key(shot, i + 1); return B['c'].copy(), B['z'], B
    B = key(shot, i + 1); cam = slerp(A['cam'], B['cam'], f); pr = A['proj'] * (1 - f) + B['proj'] * f; da, db = splat(A, cam, pr), splat(B, cam, pr); D_ = behind(np.where(da == 0, db, np.where(db == 0, da, np.minimum(da, db)))); ca, ha, oa, na = look_up(A, cam, pr, D_); cb, hb, ob, nb = look_up(B, cam, pr, D_); wa, wb = (1 - f) * (1 - ha) ** 2 * (1.0005 - st(oa, 0, 1)) + 1e-5 * (1.001 - oa), f * (1 - hb) ** 2 * (1.0005 - st(ob, 0, 1)) + 1e-5 * (1.001 - ob); q = (wa / (wa + wb))[..., None]; return patch(ca * q + cb * (1 - q), na & nb, D_), D_, dict(view=np.linalg.inv(cam), proj=pr, cam=cam)
# ------------------------------------------------------------------- weather
def ripple(c, d, z, t, amp=2.2):
    """Lets still water move a little"""
    p, r = world(d, z); m = ((p[..., 2] < .02) & (d < 3e4)).astype(np.float32); m = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5))), (0, 0), 2); k = amp * m * clamp(30 / np.maximum(r, 1), .12, 1.4); X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(c.shape[0], dtype=np.float32)); a = np.sin(p[..., 0] * 2.1 + p[..., 1] * 1.3 + t * 2.0) + .6 * np.sin(p[..., 1] * 3.7 - p[..., 0] * 1.9 - t * 2.9); b = np.sin(p[..., 0] * 1.7 - p[..., 1] * 2.3 + t * 1.6); return cv2.remap(c, (X + k * a).astype(np.float32), (Y + k * .6 * b).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def snow(c, d, t, n=900, wind=(-260, 90), size=1.0, a=.7, seed=1, far=60, col=(.85, .92, 1), blur=1 / 50, turb=30, soft=.8):
    """Falling flakes at many distances, hidden by whatever stands in front of them. wind: pixels per second for a flake 10 m away"""
    r = np.random.default_rng(seed); h = c.shape[0]; z = 1.6 * (far / 1.6) ** (r.random(n) ** .55); k = np.minimum(10 / z, 3.2); x0, y0, ph = r.random(n) * (W + 300), r.random(n) * (h + 300), r.random(n) * 6.28; vx, vy = wind[0] * k * r.uniform(.8, 1.2, n), wind[1] * k * r.uniform(.8, 1.2, n); x = (x0 + vx * t + turb * k * np.sin(t * 1.7 + ph)) % (W + 300) - 150; y = (y0 + vy * t + turb * .5 * k * np.cos(t * 1.3 + ph)) % (h + 300) - 150; o = np.zeros((h, W), np.float32); rad = np.clip(2.1 * k * size, .6, 7)
    for X, Y, VX, VY, R, Z in zip(x, y, vx, vy, rad, z):
        xi, yi = int(min(max(X, 0), W - 1)), int(min(max(Y, 0), h - 1))
        if d[yi, xi] < Z: continue
        b = a * min(1, R / 1.1) * (1 if R < 3 else (3 / R) ** 1.1); p, q = (int((X - VX * blur / 2) * 16), int((Y - VY * blur / 2) * 16)), (int((X + VX * blur / 2) * 16), int((Y + VY * blur / 2) * 16)); cv2.line(o, p, q, float(b), max(1, int(round(R * 1.4))), cv2.LINE_AA, 4) if abs(VX * blur) + abs(VY * blur) > R else cv2.circle(o, (int(X * 16), int(Y * 16)), int(R * 16), float(b), -1, cv2.LINE_AA, 4)
    o = np.maximum(cv2.GaussianBlur(o, (0, 0), soft), 0); return c + o[..., None] * np.array(col, np.float32)
@functools.lru_cache(4)
def cloudmap(seed): n = noise(1536, 1536, 5, 5, seed, 6); n = cv2.GaussianBlur(np.tile(n, (2, 2)), (0, 0), 1); q = np.linspace(0, 1, 1536); return ((n[:1536, :1536] - n.mean()) / n.std()).astype(np.float32)
def sheets(c, t, k, col, speed=900, seed=3, sx=.55, sy=1.3):
    """Blown snow in rolling sheets"""
    h = c.shape[0]; m = cloudmap(seed); X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(h, dtype=np.float32)); f = lambda sp, a, b, o: cv2.remap(m, np.abs((X * a - sp * t + Y * .22 + o) % 3070 - 1535).astype(np.float32), np.abs((Y * b + 40 * np.sin(t * .9) + o * 2) % 3070 - 1535).astype(np.float32), cv2.INTER_LINEAR); q = clamp(.5 + .26 * f(-speed, sx, sy, 0) + .18 * f(-speed * 1.7, sx * 1.6, sy * 1.7, 700)) * k; q = clamp(q)[..., None]; return c * (1 - q) + np.array(col, np.float32) * q
# -------------------------------------------------------------------- shots
SH = []
def shot(a, b, x=0.0):
    """x: seconds of cross-fade into this shot"""
    def deco(f): SH.append((a, b, x, f)); return f
    return deco
def U(t, a, b, m=.12): return clamp((t - a + m) / (b - a + 2 * m))
def pop(k, tx, x, y, size, t, t0, i=4, col=(1, 1, 1), tr=0., al='c', sh=.5, a=1., rise=16):
    q = outq((t - t0) / .45)
    if q > 0: text(k, tx, x, y + rise * (1 - q), size, i, col, a * q, tr, al, sh)
def fit(c): return c if c.shape[0] == H else cv2.resize(c, (W, H))
A1, B1, B2, C1, C2, C3, D1, D2, D3 = (s(i) - .10 for i in ('a1', 'b1', 'b2', 'c1', 'c2', 'c3', 'd1', 'd2', 'd3')); E1, E2, E3, F1, F2, G1, G2, H1 = (s(i) - .10 for i in ('e1', 'e2', 'e3', 'f1', 'f2', 'g1', 'g2', 'h1')); HUTT = w('c1', 'They') - .10; LEFT = w('d3', 'And') - .10; FIRST = w('g2', 'But') - .10; STILL = w('e2', 'And') - .10

@shot(-1, B1)
def hook(t):
    c, d, z = view('hook', U(t, 0, B1)); c = ripple(c, d, z, t); k0 = 1 - sm(t, -.4, 2.2); c = fog(np.dstack([c[..., :3], c[..., 3:]]), d, z, (.100, .150, .182), 72 - 30 * k0, 0, 20, .5, 18, 1.0, t=t); c = snow(c, d, t, 420, (-70, 60), .8, .22, 5, 40, (.7, .8, .85)); c = tone(c, 3.0); sv, k = canvas(resharp(finish(c, .22, .62, .55, .020, seed=int(t * 30))))
    pop(k, 'THIS SHIP SAILED FOR', W / 2, 300, 44, t, -.3, 3, PALE, .22); q = outq((t - w('a1', 'thirty') + .15) / .4 if False else (t + .2) / .5); text(k, '38 YEARS', W / 2, 478, 196, 4, (1, 1, 1), q, .01, sh=.45); pop(k, 'WITH NOBODY ON IT', W / 2, 566, 44, t, w('a1', 'With') - .1, 3, GOLD, .28); return sv, k
@shot(B1, B2)
def model(t):
    c = slate().copy(); u = lin(t, B1, B1 + 3.4); g = photo(D + '/ref/p1.jpg')[70:800, 8:1252]; bt = w('b1', 'A') - .15; q = outq((t - bt) / .8); n = nkeys('model'); i = min(n - 1, int(round(clamp((t - bt) / (B2 - bt)) * (n - 1)))); K = key('model', i); al = clamp(K['c'][..., 3:4]); m = tone(K['c'][..., :3] / np.maximum(al, 1e-3), 3.4); y0 = 700; mh = m.shape[0]; dy = int(60 * (1 - q)); al = al * q; c[y0 + dy:y0 + dy + mh] = c[y0 + dy:y0 + dy + mh] * (1 - al) + resharp(m, .3) * al; sv, k = canvas(finish(c, .10, .8, .35, .016, seed=int(t * 30)))
    p = outq((t - B1 + .15) / .7); f = 1 - outq((t - bt + .25) / .9); k.save(); k.translate(W / 2, 500 + 330 * f + 50 * (1 - p)); k.scale(1 + .05 * f + .008 * (t - B1), 1 + .05 * f + .008 * (t - B1)); print_(k, g, 0, 0, 900, -1.2 - 1.2 * f, 16, 1); k.restore(); pop(k, 'THE REAL SHIP, 1931', 92, 180, 30, t, bt + .2, 3, PALE, .16, 'l')
    def pj(x, zz): v = K['proj'] @ (K['view'] @ np.array([35 - x, 0, zz, 1.])); return (v[0] / v[3] * .5 + .5) * W, y0 + (.5 - v[1] / v[3] * .5) * mh
    g0 = w('b1', 'cargo') + .1; q = sm(t, g0, g0 + .7); yb = pj(0, -4.4)[1] + 46
    if q > 0: xa, xb = pj(0, -4.4)[0], pj(70, -4.4)[0]; m_ = (xa + xb) / 2; ln(k, m_ - (m_ - xa) * q, yb, m_ + (xb - m_) * q, yb, .85, 2); [ln(k, x, yb - 13, x, yb + 13, .85 * q, 2) for x in (m_ - (m_ - xa) * q, m_ + (xb - m_) * q)]; pop(k, '230 FEET', W / 2, yb + 50, 36, t, g0 + .3, 4, (1, 1, 1), .14)
    for j, (lab, x, zz, dx, dy_, al_) in enumerate((("CROW'S NEST", 18.6, 16.7, -40, -92, 'r'), ('WHEELHOUSE', 32.2, 9.0, -14, -160, 'c'), ('FUNNEL', 53.6, 14.6, 74, -96, 'l'))):
        q = sm(t, g0 + .5 + .22 * j, g0 + .9 + .22 * j)
        if q > 0: px, py = pj(x, zz); ln(k, px, py, px + dx * q, py + dy_ * q, .75, 2); dot(k, px, py, 5, GOLD, q); text(k, lab, px + dx + (0 if al_ == 'c' else 12 if al_ == 'l' else -12), py + dy_ + (-14 if al_ == 'c' else 9), 25, 3, PALE, q, .14, al_)
    return sv, k
@shot(B2, C1)
def aerial(t):
    c, d, z = view('aerial', .5 + .5 * U(t, B2, C1)); c = tone(c[..., :3], 1.45); c = resharp(finish(c, .10, .92, .42, .014, (.0, .014, .030), (.022, .006, -.022), 1.08, 1.10, seed=int(t * 30))); c = shade(shade(c, 500, 210, .42), 1480, 180, .45); sv, k = canvas(c); x, y = project((8.2, 1.5, 9), z); q = sm(t, B2 + .35, B2 + .9); ln(k, x, y, x + (W / 2 - x) * q * .4, y + (560 - y) * q, .95 * q, 2.5); dot(k, x, y, 7, GOLD, q); pop(k, 'OCTOBER 1931', W / 2, 526, 60, t, B2 + .5, 4, (1, 1, 1), .10, sh=.9); pop(k, 'NORTH COAST OF ALASKA', W / 2, 462, 30, t, B2 + .7, 4, (1, 1, 1), .20, sh=.9); return sv, k
@functools.lru_cache(2)
def manpath(h):
    u = h / 100; q = skia.Path(); q.addCircle(0, -88 * u, 11 * u); b = skia.Path(); b.addRoundRect(skia.Rect.MakeLTRB(-17 * u, -74 * u, 17 * u, -26 * u), 12 * u, 12 * u); q = skia.Op(q, b, skia.kUnion_PathOp)
    for x in (-14.5, 1.5): g = skia.Path(); g.addRoundRect(skia.Rect.MakeLTRB(x * u, -44 * u, (x + 13) * u, 0), 5 * u, 5 * u); q = skia.Op(q, g, skia.kUnion_PathOp)
    return q
def man(k, x, y, h, col, a): k.save(); k.translate(x, y); k.drawPath(manpath(h), skia.Paint(AntiAlias=True, Color4f=skia.Color4f(*col, a))); k.restore()
@shot(C1, HUTT)
def crew(t):
    c = slate(9); sv, k = canvas(finish(c, .1, .8, .4, .016, seed=int(t * 30))); g = photo(D + '/ref/p4.jpg'); g = g[20:955, 8:606]; p = outq((t - C1 + .1) / .6); k.save(); k.translate(W / 2, 560 + 40 * (1 - p)); zz = 1 + .010 * (t - C1); k.scale(zz, zz); print_(k, g, 0, 0, 560, 1.0, 16, p); k.restore(); fl = w('c1', 'got') - .1; fi = w('c1', 'Fifteen') - .05
    for i in range(37):
        row, cl = divmod(i, 13) if i < 26 else (2, i - 26); nrow = (13, 13, 11)[row]; x = W / 2 + (cl - (nrow - 1) / 2) * 66; y = 1178 + row * 96; stay = i % 37 in STAY; a0 = outq((t - C1 - .15 - i * .012) / .4); q = sm(t, fl + .035 * (i % 9), fl + .9 + .035 * (i % 9))
        if stay: r = sm(t, fi, fi + .4); man(k, x, y, 74, tuple(p_ * (1 - r) + g_ * r for p_, g_ in zip(PALE, GOLD)), a0)
        elif q < 1: man(k, x, y - 150 * q * q, 74, PALE, a0 * (1 - q))
        else: man(k, x, y, 74, PALE, .14)
    return sv, k
STAY = set(np.random.default_rng(2).permutation(37)[:15].tolist())
def camp_(t, shot_, u, storm, seed=1):
    c, d, z = view(shot_, u); c = c[..., :3].copy(); p, r = world(d, z); fl = .86 + .14 * math.sin(t * 7.1) * math.sin(t * 3.3 + 1); hot = (c.max(-1) > .55) & (c[..., 0] > c[..., 2] * 1.6); c[hot] *= fl; c = fog(np.dstack([c, c[..., :1] * 0 + 1]), d, z, (.110, .115, .150), 620, 0, 9, .5, 25, .35, t=t); c = cv2.GaussianBlur(np.where(c.max(-1, keepdims=True) > .7, c, 0), (0, 0), 22) * .5 + c
    if storm > 0: k = 1 - np.exp(-np.maximum(np.minimum(r, 400) - 2, 0) / (90 - 74 * storm)); k = k[..., None] * min(1, storm * 1.6); c = c * (1 - k) + np.array((.085, .102, .135), np.float32) * k; c = sheets(c, t, .78 * storm, (.125, .148, .188), 1500, seed); c = snow(c, d, t, int(500 + 4200 * storm), (-1900 * storm - 60, 80 + 250 * storm), .40, .012 + .063 * storm, 3, 50, blur=1 / 28, soft=1.0 + .6 * storm)
    else: c = snow(c, d, t, 380, (-60, 80), .8, .10, 5, 40)
    return c, d, z
@shot(HUTT, C2)
def camp(t): c, d, z = camp_(t, 'camp', U(t, HUTT, C2) * .7, .0); sv, k = canvas(resharp(finish(tone(c, 3.5), .32, .60, .50, .018, (.0, .010, .024), (.01, 0, -.01), 1.05, 1.08, seed=int(t * 30)))); return sv, k
@shot(C2, C3 - .55, .30)
def blizzard(t): q = sm(t, C2 - .2, C2 + .8); c, d, z = camp_(t, 'camp', .7 + .3 * U(t, C2, C3), .25 + .75 * q); return canvas(finish(tone(c, 3.5), .15, .75, .50, .024, seed=int(t * 30)))
@shot(C3 - .55, D2, 1.1)
def gone(t):
    q = 1 - sm(t, C3 - .4, C3 + 1.5); c, d, z = camp_(t, 'gone', .25 + .75 * U(t, C3 - .5, D2), q if q > .02 else 0); c = resharp(finish(tone(c, 3.5), .32, .60, .50, .018, (.0, .010, .024), (.01, 0, -.01), 1.05, 1.08, seed=int(t * 30))); tn = w('c3', 'No') - .05; a = sm(t, tn, tn + .25) * (1 - sm(t, tn + .35, D2 - .15))
    if a > 0:                                                  # the outline of the ship where it had been, behind the hut
        u = .25 + .75 * U(t, C3 - .5, D2); cc, dc, zc = camp_(t, 'camp', u, 0); p, r = world(dc, zc); m = ((np.abs(p[..., 1]) < 7.5) & (np.abs(p[..., 0]) < 36.5) & (p[..., 2] > 1.4) & (dc < 3e4) & (dc > 45)).astype(np.float32); m = clamp(cv2.GaussianBlur(cv2.dilate(m, np.ones((2, 2))), (0, 0), .8)) * clamp((p[..., 2] - 1.4) / 2.5 + (dc > 3e4)); g = (m * .62 * a * (.86 + .14 * math.sin(t * 5)))[..., None]; cc = finish(tone(cc, 3.5), .32, .60, .50, .018, (.0, .010, .024), (.01, 0, -.01), 1.05, 1.08, seed=int(t * 30)); c = c * (1 - g) + cc * g
    return canvas(c)
# ------- the map
LA0, LO0 = math.radians(70.6), math.radians(-157.5)
def xy(lo, la): la, lo = math.radians(la), math.radians(lo); r = math.acos(math.sin(LA0) * math.sin(la) + math.cos(LA0) * math.cos(la) * math.cos(lo - LO0)); n = 6371 * (r / math.sin(r) if r else 1); return n * math.cos(la) * math.sin(lo - LO0), n * (math.cos(LA0) * math.sin(la) - math.sin(LA0) * math.cos(la) * math.cos(lo - LO0))
@functools.lru_cache(1)
def mapimg(): z = np.load(f'{KD}map/000.npz'); a = z['rgba'].astype(np.float32)[..., :3]; d = z['z']; d2 = cv2.resize(d, (W, H), interpolation=cv2.INTER_NEAREST); p, _ = world(d2, z); g = cv2.resize(.55 + .45 * st(-np.hypot(p[..., 0] + 40, (p[..., 1] - 90) * .8), -560, -120), (a.shape[1], a.shape[0])); return clamp(tone(a, 2.1) * g[..., None]).astype(np.float32), dict(view=z['view'], proj=z['proj'])
class Map:
    def __init__(m, cx, cy, zoom):
        im, m.z = mapimg(); f = im.shape[1] / W; X = project((cx, cy, 1.5), m.z); x0 = min(max(X[0] - W / 2 / zoom, 0), W - W / zoom); y0 = min(max(X[1] - H * .46 / zoom, 0), H - H / zoom); m.x0, m.y0, m.zoom = x0, y0, zoom; m.im = cv2.warpAffine(im, np.float32([[zoom / f, 0, -x0 * zoom], [0, zoom / f, -y0 * zoom]]), (W, H), flags=cv2.INTER_AREA if zoom < f else cv2.INTER_CUBIC)
    def at(m, lo, la): x, y = project((*xy(lo, la), 1.5), m.z); return (x - m.x0) * m.zoom, (y - m.y0) * m.zoom
    def canvas(m, t): return canvas(resharp(finish(m.im, .10, .85, .55, .016, (.0, .012, .026), (.02, .004, -.02), .95, 1.12, seed=int(t * 30))))
def places(k, m, names, sz=27):
    for nm, lo, la, dx, dy in names: x, y = m.at(lo, la); dot(k, x, y, 4.5, (1, 1, 1), .9); text(k, nm, x + dx, y + dy, sz, 4, (1, 1, 1), .95, .02, 'l', .9)
def mark(k, x, y, t, t0, col=(1, 1, 1)):
    q = outq((t - t0) / .4)
    if q <= 0: return
    dot(k, x, y, 26, GOLD, .35 * q, blur=12); dot(k, x, y, 9 * q, col); dot(k, x, y, 18, col, .8 * q, 2); r = (t - t0) / .9
    if r < 1: dot(k, x, y, 18 + 70 * r, col, .7 * (1 - r) ** 1.5, 2.5)
CAMPP, FOUND = (-156.95, 71.36), (-158.45, 70.93)
@shot(D2, D3)
def hunter(t):
    u = sm(t, D2, D3 + .2); a, b = xy(*CAMPP), xy(*FOUND); m = Map((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6, 2.35 + .35 * u); sv, k = m.canvas(t); places(k, m, (('Point Barrow', -156.48, 71.38, 20, 40),), 32); x0, y0 = m.at(*CAMPP); x1, y1 = m.at(*FOUND); mark(k, x0, y0, t, D2 - .3); pop(k, 'the hut', x0 - 34, y0 - 30, 38, t, D2 - .2, 4, (1, 1, 1), .02, 'r', .9); hs = w('d2', 'hunter') - .1; q = sm(t, hs, hs + .9)
    if q > 0: p = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(*GOLD, .95), Style=skia.Paint.kStroke_Style, StrokeWidth=4); p.setPathEffect(skia.DashPathEffect.Make([15, 13], 0)); k.drawLine(x0, y0, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, p)
    mark(k, x1, y1, t, hs + .8, GOLD); pop(k, 'the ship', x1 - 40, y1 - 34, 44, t, hs + .85, 4, GOLD, .02, 'r', .9); pop(k, '45 MILES', (x0 + x1) / 2 + 70, (y0 + y1) / 2 + 40, 66, t, w('d2', 'Forty-five') - .1, 4, (1, 1, 1), .04, 'l', .9); return sv, k
@shot(D3, LEFT)
def furs(t):
    sv, k = canvas(finish(slate(9), .1, .8, .4, .016, seed=int(t * 30))); g = photo(D + '/ref/h3.jpg'); g = g[8:-8, 8:-8]; p = outq((t - D3 + .1) / .6); k.save(); k.translate(W / 2, 760 + 40 * (1 - p)); zz = 1 + .014 * (t - D3); k.scale(zz, zz); print_(k, g, 0, 0, 960, -1.0, 16, p); k.restore(); pop(k, 'TAKING SUPPLIES OFF THE BAYCHIMO', W / 2, 1150, 31, t, D3 + .3, 3, PALE, .12); return sv, k
@shot(LEFT, E1, .15)
def deck(t):
    c, d, z = view('deck', U(t, LEFT, E1)); c = fog(np.dstack([c[..., :3], c[..., 3:]]), d, z, (.15, .19, .225), 60, 0, 30, .7, 5, 1.0, seed=11, t=t); c = snow(c, d, t, 900, (-210, 190), .75, .28, 6, 40); return canvas(resharp(finish(tone(c, 1.75), .16, .75, .55, .020, seed=int(t * 30))))
@shot(E1, E2, .15)
def drift(t):
    c, d, z = view('drift', .30 + .45 * U(t, E1, E2)); c = ripple(c, d, z, t, 2.6); c = fog(np.dstack([c[..., :3], c[..., 3:]]), d, z, (.36, .22, .15), 700, 0, 8, .4, 60, .25, seed=21, t=t); return canvas(resharp(finish(tone(c, .62), .30, .55, .55, .020, (.0, .010, .030), (.02, .004, -.02), 1.15, 1.12, seed=int(t * 30))))
@shot(E2, STILL)
def portrait(t):
    sv, k = canvas(finish(slate(9), .1, .8, .4, .016, seed=int(t * 30))); g = photo(D + '/ref/h1.jpg')[4:456, 3:336]; p = outq((t - E2 + .1) / .6); k.save(); k.translate(W / 2, 660 + 40 * (1 - p)); zz = 1 + .010 * (t - E2); k.scale(zz, zz); print_(k, g, 0, 0, 610, 1.1, 18, p); k.restore(); pop(k, 'ISOBEL WYLIE HUTCHISON', W / 2, 1166, 38, t, w('e2', 'explorer') - .3, 4, (1, 1, 1), .16); pop(k, 'Scottish botanist and explorer', W / 2, 1212, 31, t, w('e2', 'explorer') - .1, 3, PALE, .02); q0 = w('e2', 'rusty') - .5; ln(k, W / 2 - 34 * sm(t, q0, q0 + .4), 1252, W / 2 + 34 * sm(t, q0, q0 + .4), 1252, .9 * sm(t, q0, q0 + .1), 3, GOLD); pop(k, '\u201cRust-stained and battered', W / 2, 1316, 42, t, q0 + .1, 2, (1, 1, 1), .01); pop(k, 'by the frozen seas.\u201d', W / 2, 1368, 42, t, q0 + .25, 2, (1, 1, 1), .01); return sv, k
@shot(STILL, F1, .12)
def wheel(t):
    n = nkeys('wheel'); f = min(n - 1, max(0, (t - STILL + .1) * 30 * WHEELK)); i = int(f); K = key('wheel', i); c, d = K['c'][..., :3], K['z']
    c = snow(c.copy(), d, t, 130, (-46, 30), .55, .10, 4, 5, turb=60, blur=1 / 60); c = snow(c, np.where(d > 6, d, 0), t, 700, (-420, 170), .8, .20, 7, 40); return canvas(resharp(finish(tone(c, 2.2), .26, .66, .55, .022, (.0, .010, .022), (.004, .002, 0), 1.10, 1.08, seed=int(t * 30))))
WHEELK = 1.0
@shot(F1, F2)
def seen(t):
    u = sm(t, F1 - .3, F2 + .3); m = Map(20, 120, 1.0 + .10 * u); sv, k = m.canvas(t); [text(k, nm, *m.at(lo, la), z_, 3, PALE, .9, tr, sh=.8) for nm, lo, la, z_, tr in (('ALASKA', -154.6, 69.55, 58, .42), ('BEAUFORT SEA', -152.0, 73.4, 26, .28), ('CHUKCHI SEA', -162.9, 73.4, 26, .28))]; places(k, m, (('Point Barrow', -156.48, 71.38, 20, 44), ('Wainwright', -160.03, 70.64, 22, 30)))
    for j, (yr, wh, lo, la, dx, dy) in enumerate((('1933', 'boarded', -160.9, 70.80, -46, -100), ('1934', 'boarded again', -159.1, 71.32, -70, -190), ('1935', 'seen again', -155.0, 71.75, -10, -130), ('1962', 'still drifting', -152.3, 71.42, 0, -112))):
        t0 = F1 + .15 + (F2 - F1 - .9) * (j / 3) ** .85; q = outq((t - t0) / .4)
        if q > 0: x, y = m.at(lo, la); col = GOLD if yr == '1962' else (1, 1, 1); mark(k, x, y, t, t0, col); ln(k, x + dx * .16, y + dy * .16, x + dx * q, y + dy * q, .8 * q, 2); text(k, yr, x + dx, y + dy - 46, 58, 4, col, q, .04, 'c', .9); text(k, wh, x + dx, y + dy - 12, 29, 4, (1, 1, 1), .95 * q, .03, 'c', .9)
    text(k, 'positions approximate', W / 2, 1650, 27, 4, (1, 1, 1), .85, .04, sh=.9); return sv, k
@functools.lru_cache(4)
def aur(i): return cv2.resize(aurora(key('last', 0), 4, 1.0, t=i * .4, half=True), (W, H), interpolation=cv2.INTER_CUBIC)
@shot(F2, G1, .2)
def last(t):
    c, d, z = view('last', U(t, F2, G1)); sk = cv2.GaussianBlur((d > 3e4).astype(np.float32), (0, 0), .7); q = (t - F2 + 1) / .4; i = int(q); au = aur(i) * (1 - (q - i)) + aur(i + 1) * (q - i); K0 = key('last', 0); y0 = project((-30000, 27000, 0), K0)[1]; dy = project((-30000, 27000, 0), z)[1] - y0; dx = project((-30000, 27000, 0), z)[0] - project((-30000, 27000, 0), K0)[0]; sh = lambda im: cv2.warpAffine(im, np.float32([[1, 0, dx], [0, 1, dy]]), (W, H), borderMode=cv2.BORDER_REPLICATE); au = sh(au); hz = y0 + dy; up = st(hz - np.arange(H)[:, None], 0, 420); c = c[..., :3] + (au * .30 * (.25 + .75 * up)[..., None] + sh(STARS()) * up[..., None] * .22) * sk[..., None]; refl = cv2.GaussianBlur(au, (0, 0), 90).mean(0)[None]; c = fog(np.dstack([c, sk]), np.where(sk > .5, 5e4, d), z, (.018, .036, .046), 420, 0, 10, .5, 40, .35, 12, t=t); c = snow(c, d, t, 260, (-40, 50), .7, .05, 8, 40); sv, k = canvas(resharp(finish(tone(c, 2.4), .30, .55, .50, .022, (.0, .010, .022), (0, .01, 0), 1.02, 1.08, seed=int(t * 30))))
    pop(k, 'LAST SEEN', W / 2, 300, 44, t, F2 + .1, 3, PALE, .30); pop(k, '1969', W / 2, 470, 190, t, w('f2', '1969') - .15, 4, (1, 1, 1), .03, sh=.45); return sv, k
@functools.lru_cache(1)
def STARS(): return stars(np.ones((H, W)))
@shot(G1, G2)
def empty(t):
    c, d, z = view('empty', U(t, G1, G2)); c = resharp(finish(tone(c[..., :3], 1.30), .10, .92, .50, .014, (.0, .014, .030), (.012, .004, -.012), .98, 1.10, seed=int(t * 30))); c = shade(shade(c * .86, 330, 230, .45), 1480, 180, .5); sv, k = canvas(c); a = outq((t - G1) / .5); R = 215; cx, cy = W / 2 + 190 * math.sin(t * .9 + .6), 860 + 170 * math.sin(t * 1.27); nv = w('g1', 'never') - .05; f = sm(t, nv, nv + .25); col = tuple(p * (1 - f) + q * f for p, q in zip((1, 1, 1), GOLD))
    for q in range(4): sx, sy = ((-1, -1), (1, -1), (1, 1), (-1, 1))[q]; X, Y = cx + sx * R, cy + sy * R; ln(k, X, Y, X - sx * 56, Y, .95 * a, 4, col); ln(k, X, Y, X, Y - sy * 56, .95 * a, 4, col)
    ln(k, cx - 14, cy, cx + 14, cy, .9 * a, 2.5, col); ln(k, cx, cy - 14, cx, cy + 14, .9 * a, 2.5, col); yy = cy - R + (t * .55 % 1) * 2 * R; ln(k, cx - R, yy, cx + R, yy, .35 * a * (1 - f), 2); pop(k, 'THE SEARCH', W / 2, 262, 40, t, G1 - .1, 4, (1, 1, 1), .28, sh=.9); pop(k, '2006', W / 2, 400, 150, t, G1 + .05, 4, (1, 1, 1), .03, sh=.8); pop(k, 'NOT FOUND', cx, cy + R + 62, 40, t, nv, 4, GOLD, .18, sh=.9); return sv, k
def deep(c, d, z, t):
    p, r = world(d, z); far = d > 3e4; r = np.where(far, 300, r); k = 1 - np.exp(-np.maximum(r - 8, 0) / 34); up = clamp(.45 + .55 * (np.linspace(1.15, -.35, c.shape[0])[:, None])); col = np.array((.002, .010, .020)) + up[..., None] ** 1.6 * np.array((.008, .060, .092)); c = c * np.array((.24, .46, .58)) * (1 - k[..., None]) + col * k[..., None]; X, Y = np.meshgrid(np.linspace(0, 1, W), np.linspace(0, 1, c.shape[0])); a = np.arctan2(X - .62, Y + .35); ry = sum(np.sin(a * f + t * v + o) for f, v, o in ((41, .33, 0), (67, -.45, 2), (103, .6, 4))) / 3; return c + (clamp(ry) ** 1.6 * np.exp(-Y * 2.3) * .055)[..., None] * np.array((.25, .80, 1.0))
@shot(G2, FIRST, .25)
def wreck(t):
    c, d, z = view('wreck', U(t, G2, FIRST)); c = deep(c[..., :3], d, z, t); c = snow(c, d, t, 520, (16, 22), .40, .06, 9, 24, (.5, .85, 1), 1 / 60, 26); return canvas(resharp(finish(tone(c, 2.6), .24, .60, .62, .022, (.0, .012, .022), (0, 0, 0), 1.05, 1.08, seed=int(t * 30))))
@shot(FIRST, 1e9, .5)
def ghost(t):
    c, d, z = view('ghost', U(t, FIRST, DUR)); c = ripple(c, d, z, t, 2.4); q = sm(t, FIRST - .2, H1 + .3); c = fog(np.dstack([c[..., :3], c[..., 3:]]), d, z, (.050, .074, .092), 22 + 26 * q, 0, 22, .7, 22, 1.0, 31, t=t); c = snow(c, d, t, 420, (-60, 60), .8, .06, 5, 40); sv, k = canvas(resharp(finish(tone(c, 5.0), .22, .62, .55, .022, seed=int(t * 30)) * float(1 - .92 * sm(t, DUR - .5, DUR - .02)))); f = 1 - sm(t, DUR - .5, DUR - .1); lk, fo = w('h1', 'Like') - .1, w('h1', 'follow') - .1; wl, wa_, wf = width('LIKE', 112, 4, .06), width('&', 88, 2, 0), width('FOLLOW', 112, 4, .06); x0 = W / 2 - (wl + wa_ + wf + 68) / 2; pop(k, 'LIKE', x0, 420, 112, t, lk, 4, (1, 1, 1), .06, 'l', a=f); pop(k, '&', x0 + wl + 34, 420, 88, t, lk + .15, 2, PALE, .0, 'l', a=f); pop(k, 'FOLLOW', x0 + wl + wa_ + 68, 420, 112, t, fo, 4, GOLD, .06, 'l', a=f); return sv, k
# ----------------------------------------------------------------- captions
def _caps():
    out = []
    for i, l in T.d.items():
        if i == '_dur': continue
        Q = [list(q) for q in l['words']]
        for a, v in NR.SWAP.items():
            ks = a.split(); lw = [q[0].lower().strip('.,?!') for q in Q]
            for j in range(len(Q) - len(ks) + 1):
                if lw[j:j + len(ks)] == ks: tail = Q[j + len(ks) - 1][0][-1]; Q[j:j + len(ks)] = [[v + (tail if tail in '.,?!' else ''), Q[j][1], Q[j + len(ks) - 1][2]]]; break
        ph = [[]]
        for q in Q: ph[-1].append(q); ph[-1][-1][0][-1] in '.?!' and ph.append([])
        for g in filter(None, ph):                          # one sentence at a time, split as evenly as it goes
            ln_ = lambda a: len(' '.join(x[0] for x in a)); best = None
            for n in range(1, 5):
                for cut in __import__('itertools').combinations(range(1, len(g)), n - 1):
                    e_ = (0, *cut, len(g)); parts = [g[a:b] for a, b in zip(e_, e_[1:])]; m = max(map(ln_, parts))
                    if m <= 28: sc = m - min(map(ln_, parts)) - 9 * sum(a[-1][0][-1] == ',' for a in parts[:-1]) + 6 * sum(a[-1][0].lower() in ('a', 'the', 'an', 'to', 'of', 'and', 'in') for a in parts[:-1]); best = (sc, parts) if best is None or sc < best[0] else best
                if best: break
            out += best[1] if best else [g]
    return out
CAPS = _caps()
def captions(k, t, y=1530, size=70):
    for n, g in enumerate(CAPS):
        a = g[0][1] - .06; nx = CAPS[n + 1][0][1] - .06 if n + 1 < len(CAPS) else 1e9; b = min(nx, g[-1][2] + .55)
        if not a <= t < b: continue
        ws = [q[0] for q in g]; sp = size * .27; wd = [width(q, size, 4, 0) for q in ws]; tot = sum(wd) + sp * (len(ws) - 1); f = min(1, 960 / tot); q_ = outq((t - a) / .16); k.save(); k.translate(W / 2, y + 8 * (1 - q_)); k.scale(f, f); x = -tot / 2
        for q, z, d in zip(g, ws, wd): text(k, z, x, 0, size, 4, GOLD if q[1] - .05 <= t < q[2] + .08 else (1, 1, 1), q_, 0, 'l', .95); x += d + sp
        k.restore()
def snap(sv): return sv.toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3]
def frame(t):
    i = max(j for j, q in enumerate(SH) if t >= q[0]); a, b, x, f = SH[i]; sv, k = f(t)
    if x and t < a + x and i: old = snap(SH[i - 1][3](t)[0]).astype(np.float32); q = sm(t, a - .001, a + x); sv, k = canvas((old * (1 - q) + snap(sv).astype(np.float32) * q) / 255)
    captions(k, t); return snap(sv)
def work(q, O):
    cv2.setNumThreads(1)
    while True:
        k0 = q.get()
        if k0 is None: return
        out = f'{O.d}/{k0:05d}.mp4'; n = min(O.chunk, O.f1 - k0); t0 = time.time(); p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-threads', '1', '-x264-params', 'keyint=60:aq-mode=3:deblock=-1,-1', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out + '.part.mp4'], stdin=subprocess.PIPE)
        for f in range(k0, k0 + n): p.stdin.write(frame(f / FPS).tobytes())
        p.stdin.close(); assert p.wait() == 0; os.replace(out + '.part.mp4', out); print(f'{k0 / FPS:6.1f}s  {(time.time() - t0) / n:.2f} s/frame', flush=True)
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--a', type=float, default=0); ap.add_argument('--b', type=float, default=DUR); ap.add_argument('--workers', type=int, default=4); ap.add_argument('--chunk', type=int, default=60); ap.add_argument('--stills', nargs='+'); ap.add_argument('--cover'); O = ap.parse_args()
    if O.cover: cv2.imwrite(O.cover, snap(hook(2.95)[0])[..., ::-1]); sys.exit()
    if O.stills:
        ts = [float(q) for q in O.stills[1:]]
        def one(t): cv2.setNumThreads(1); t0 = time.time(); im = cv2.resize(frame(t)[..., ::-1], (405, 720), interpolation=cv2.INTER_AREA); return cv2.putText(im.copy(), f'{t:.2f} {time.time() - t0:.1f}s', (6, 14), 0, .4, (255, 255, 255), 1, cv2.LINE_AA)
        with mp.Pool(O.workers) as p: ims = p.map(one, ts, 1)
        n = min(5, len(ims)); ims += [ims[0] * 0] * (-len(ims) % n); cv2.imwrite(O.stills[0], np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]))
    else:
        O.d = film.BUILD + '/v_1920p30'; os.makedirs(O.d, exist_ok=True); O.f1 = int(DUR * FPS); ks = list(range(0, O.f1, O.chunk)); todo = [q for q in ks if not os.path.exists(f'{O.d}/{q:05d}.mp4') and O.a * FPS - O.chunk < q < O.b * FPS]; print(len(todo), 'of', len(ks), 'chunks', flush=True); q = mp.Queue(); [q.put(v) for v in todo + [None] * O.workers]; ps = [mp.Process(target=work, args=(q, O)) for _ in range(O.workers)]; [p.start() for p in ps]; [p.join() for p in ps]; assert not any(p.exitcode for p in ps)
        if all(os.path.exists(f'{O.d}/{q:05d}.mp4') for q in ks): open(f'{O.d}/list.txt', 'w').write(''.join(f"file '{q:05d}.mp4'\n" for q in ks)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-i', f'{O.d}/list.txt', '-c', 'copy', film.BUILD + '/video.mp4'], check=True); print('joined')
