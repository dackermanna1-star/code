"""Loose locks laid over the library hair: they break its cut-out edges, follow a real growth pattern from the
crown (or the parting), and feather onto the skin at the hairline."""
import numpy as np
from PIL import Image, ImageDraw
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import outfit
from outfit import co_of, unit, sm
COLS = 8
def sheet(seed=5, S=1024):
    """Eight locks side by side, root at the top. Grey is brightness, alpha is hair."""
    r = np.random.default_rng(seed); K = 3; W = S * K // COLS; out = Image.new('RGBA', (S, S), (120, 120, 120, 0))
    for c in range(COLS):
        im = Image.new('L', (W, S * K), 0); al = Image.new('L', (W, S * K), 0); d, a = ImageDraw.Draw(im), ImageDraw.Draw(al); n = [58, 50, 44, 38, 30, 20, 9, 5][c]
        for k in range(n):
            x0 = r.normal(.5, .19); x0 = np.clip(x0, .06, .94); x1 = .5 + (x0 - .5) * r.uniform(.35, .95) + r.normal(0, .05); ph, am, fr = r.uniform(0, 6.3), r.uniform(.004, .022), r.uniform(.5, 1.6); y0, y1 = r.uniform(0, .34) ** 1.0, r.uniform(.66, .995); b = int(np.clip(r.normal(128, 30), 60, 220)); t = np.linspace(0, 1, 40); X = (x0 + (x1 - x0) * t ** 1.4 + am * np.sin(ph + fr * 6.3 * t)) * W; Y = (y0 + (y1 - y0) * t) * S * K; w0 = r.uniform(2.2, 4.4) * K / 2
            for i in range(39): w = max(1, int(round(w0 * (1 - .78 * t[i] ** 1.5) * min(1, .15 + t[i] * 7)))); d.line((X[i], Y[i], X[i + 1], Y[i + 1]), fill=b, width=w); a.line((X[i], Y[i], X[i + 1], Y[i + 1]), fill=255, width=w)
        im, al = [np.asarray(q.resize((S // COLS, S), Image.LANCZOS), float) for q in (im, al)]; g = np.where(al > 6, im / np.maximum(al / 255, .03), 120); out.paste(Image.merge('RGBA', [Image.fromarray(np.clip(g, 0, 255).astype(np.uint8))] * 3 + [Image.fromarray(al.astype(np.uint8))]), (c * S // COLS, 0))
    return out
class Shell:
    def __init__(s, ob, alpha, c0):
        me = ob.data; s.V = co_of(me); s.F = [tuple(p.vertices) for p in me.polygons]; s.T = BVHTree.FromPolygons([Vector(v) for v in s.V], s.F); uv = me.uv_layers.active.data; s.U = [[tuple(uv[i].uv) for i in p.loop_indices] for p in me.polygons]; s.al = np.asarray(alpha, float) / 255; s.N = np.array([p.normal[:] for p in me.polygons]); s.C = np.array([s.V[list(f)].mean(0) for f in s.F]); s.A = np.array([p.area for p in me.polygons]); s.N *= np.where(((s.C - c0) * s.N).sum(1) < 0, -1, 1)[:, None]
    def uvat(s, f, p):
        q = s.V[list(s.F[f])]; w = 1 / (np.linalg.norm(q - p, axis=1) + 1e-5) ** 2; return (np.array(s.U[f]) * (w / w.sum())[:, None]).sum(0)
    def near(s, p):
        """(point, outward normal, distance, hair here?)"""
        h = s.T.find_nearest(Vector(p)); q = np.array(h[0]); u = s.uvat(h[2], q) % 1; H, W = s.al.shape; return q, s.N[h[2]], h[3], s.al[int((1 - u[1]) * (H - 1)), int(u[0] * (W - 1))] > .45, h[2]
    def grain(s, f):
        """Direction on the surface in which the texture's strands run towards their tips."""
        q, u = s.V[list(s.F[f][:3])], np.array(s.U[f][:3]); e1, e2, a, b = q[1] - q[0], q[2] - q[0], u[1] - u[0], u[2] - u[0]; det = a[0] * b[1] - b[0] * a[1]
        return unit(-(e2 * a[0] - e1 * b[0]) * np.sign(det)) if abs(det) > 1e-9 else np.array([0, 0, -1.])
def grow(who, shell_ob, alpha, headtree, headco):
    r = np.random.default_rng(11); c0 = np.array([0, headco[:, 1].mean(), np.percentile(headco[:, 2], 62)]); S = Shell(shell_ob, alpha, c0); top = S.V[:, 2].max(); crown = np.array([.014, S.V[:, 1].max() - .062, top]); man = who == 'adrian'; yf = S.V[:, 1].min(); V, F, UV, NR, G = [], [], [], [], []; p_ = S.A / S.A.sum()
    def flow(p, n, f):
        if man:
            front = float(sm(yf + .085, yf + .02, p[1]) * sm(top - .10, top - .045, p[2])); v = p - crown; v = v / (np.linalg.norm(v) + .012); low = float(sm(top - .055, top - .11, p[2])); v = v * (1 - .55 * front) + front * np.array([-.95, -.10, .10]) + low * np.array([0, .30, -.95]); v = unit(v - n * v.dot(n)); k = S.grain(f); k = k if k.dot(v) > 0 else -k; v = v * .4 + k * .6 * min(1., abs(k.dot(v)) * 1.6)
        else: v = S.grain(f); v = v if v[2] < .15 or abs(p[0]) < .02 else -v
        v = v - n * v.dot(n); return unit(v)
    def card(p, n, f, L, w, lift, col, steps=5, back=.4, turn=0., g=.5):
        d = flow(p, n, f); q = p - d * L * back; pts = []
        for i in range(steps):
            t = i / (steps - 1); h, hn, dist, on, hf = S.near(q); lf = .0004 + lift * t ** 1.5
            if dist < .007 and on: q, nn = h + hn * lf, hn
            else:
                k = headtree.find_nearest(Vector(q)); sk, sn = np.array(k[0]), np.array(k[1]); s_ = (q - sk).dot(sn); lo = .0010 + lf * .5; q = sk + sn * np.clip(s_, lo, max(lo, .0045 * (1 - t) + .0022)) + ((q - sk) - sn * s_); nn = unit(sn + hn * .5)
            pts.append((q, nn)); dd = flow(q, nn, hf); dd = unit(dd + np.cross(nn, dd) * turn * t); d = unit(d * .5 + dd * .5); q = q + d * L / (steps - 1)
        b0 = len(V)
        for i, (q, nn) in enumerate(pts):
            t = i / (steps - 1); d = unit((pts[min(i + 1, steps - 1)][0] - pts[max(i - 1, 0)][0])); sd = np.cross(nn, d); sd = unit(sd); ww = w * (.5 + .0 * t) * (1 - .25 * t)
            for sgn in (-1, 1): V.append(q + sd * ww * sgn - nn * .0004); NR.append(unit(nn + sd * sgn * .14)); UV.append(((col + .5 + .48 * sgn) / COLS, 1 - t * .995)); G.append(g)
        for i in range(steps - 1): a = b0 + i * 2; F.append((a, a + 1, a + 3, a + 2))
    made = edge = tries = 0; want, wedge = (430, 640) if man else (560, 260)
    while (made < want or edge < wedge) and tries < 60000:
        tries += 1; f = int(r.choice(len(p_), p=p_)); q = S.V[list(S.F[f])]; w = r.dirichlet(np.ones(len(q))); p = w @ q; n = S.N[f]
        if S.T.ray_cast(Vector(p + n * .003), Vector(n), .05)[0] is not None: continue
        if not S.near(p)[3]: continue
        d = flow(p, n, f); a = S.near(p + d * .009); rim = not a[3] or a[2] > .004; side = float(sm(top - .05, top - .10, p[2])); face = p[1] < c0[1]
        if rim:
            if edge >= wedge: continue
            L = r.uniform(.020, .034) * (1 - .35 * side) if man else r.uniform(.030, .055); over = r.uniform(.25, .55); card(p, n, f, L, r.uniform(.006, .011), r.uniform(.0004, .0022), int(r.integers(1, 6)), back=1 - over, turn=r.normal(0, .14), g=np.clip(r.normal(.5, .16), 0, 1)); edge += 1
        else:
            if made >= want: continue
            if man: L = r.uniform(.038, .060) * (1 - .52 * side); lift = r.uniform(.0004, .0036) * (1 - .6 * side)
            else: L = r.uniform(.055, .095); lift = r.uniform(.0003, .0020)
            c = int(r.integers(0, 7)); fly = r.random() < .06; card(p, n, f, L, r.uniform(.009, .015) if man else r.uniform(.008, .016), lift + (.004 if fly else 0), 7 if fly else c, steps=6, back=.35, turn=r.normal(0, .10 if man else .05), g=np.clip(r.normal(.5, .18), 0, 1)); made += 1
    ob = outfit.make('strands', V, F, 1., 1.); ob.data.uv_layers.active.data.foreach_set('uv', np.array([UV[i] for f in F for i in f], np.float32).ravel()); outfit.channel(ob, 'chG', np.array(G)); outfit.weights(ob, {'Head': np.ones(len(V))}); print('STRANDS', who, made, edge, tries, len(V)); return ob, np.array(NR, np.float32), S
