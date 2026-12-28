"""Films the stone, quickly: the same scenes as axe3d.py (which uses Blender), drawn by a small rasteriser with a shadow map, so a second of film takes seconds and not half an hour.

usage: DAWN=... stone.py making|real|kin OUTDIR [--sec 12] [--only 0,40] [--part 0/2]
making: the cobble from axe.py loses its flakes, one at each strike (strikes.json holds the times)     real: the scan itself, light raking across it     kin: every scan in the same pose
Scans: Muller and Grosman, CC BY 4.0.
"""
import sys, os, math, json, time, glob, cv2, numpy as np
from numba import njit
A = sys.argv; MODE, OUT = A[1:3]; opt = lambda k, d: type(d)(A[A.index(k) + 1]) if k in A else d
D = os.environ["DAWN"]; SEC, ONLY, FPS = opt("--sec", 12.0), opt("--only", ""), 24; PART = [int(x) for x in opt("--part", "0/1").split("/")]; W, H, SS = 1920, 1080, 1.5; cv2.setNumThreads(1)
sm = lambda x: (lambda c: c * c * (3 - 2 * c))(min(1, max(0, x)))

@njit(cache=True, fastmath=True)
def raster(p, f, w, h, zb, ib, ub, vb):
    """p: x, y in pixels and 1/depth. Nearest triangle for every pixel."""
    for k in range(len(f)):
        a, b, c = f[k, 0], f[k, 1], f[k, 2]; x0, y0, z0 = p[a]; x1, y1, z1 = p[b]; x2, y2, z2 = p[c]; ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(ar) < 1e-9: continue
        xa, xb = max(0, int(math.ceil(min(x0, x1, x2)))), min(w - 1, int(max(x0, x1, x2))); ya, yb = max(0, int(math.ceil(min(y0, y1, y2)))), min(h - 1, int(max(y0, y1, y2)))
        for y in range(ya, yb + 1):
            for x in range(xa, xb + 1):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / ar; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / ar
                if u < -1e-6 or v < -1e-6 or u + v > 1.000002: continue
                z = z0 + u * (z1 - z0) + v * (z2 - z0)
                if z > zb[y, x]: zb[y, x] = z; ib[y, x] = k; ub[y, x] = u; vb[y, x] = v

def noise(n, seed, lo, hi):
    F = np.fft.rfft2(np.random.default_rng(seed).normal(0, 1, (n, n))); k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]) * n; g = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** 1.15, 0); a = np.fft.irfft2(F * g, (n, n)); a = (a - a.mean()) / a.std(); return a.astype(np.float32)
SOFT, FINE = np.clip(.5 + noise(1024, 1, 2, 60) * .16, 0, 1), np.clip(.5 + noise(1024, 2, 90, 420) * .16, 0, 1)
gy, gx = np.gradient(cv2.GaussianBlur(FINE, (0, 0), 1.0)); BUMP = np.dstack([gx, gy]).astype(np.float32)
def take(tex, x, y, border=cv2.BORDER_CONSTANT):
    """bilinear look-up for any number of points"""
    n = len(x); m = -(-n // 4096) * 4096; X, Y = np.zeros(m, np.float32), np.zeros(m, np.float32); X[:n], Y[:n] = x, y; o = cv2.remap(tex, X.reshape(-1, 4096), Y.reshape(-1, 4096), cv2.INTER_LINEAR, borderMode=border); return o.reshape(m, *o.shape[2:])[:n]
def tri(tex, P, N, s):
    """a flat texture wrapped on from three sides"""
    n = tex.shape[0]; w = np.abs(N) ** 4; w /= w.sum(1, keepdims=True); out = 0; q = (P * s * n).astype(np.float32)
    for a, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))): m = take(tex, np.mod(q[:, i] + 37 * a, n), np.mod(q[:, j], n), cv2.BORDER_WRAP); out = out + (m * w[:, a] if m.ndim == 1 else m * w[:, a:a + 1])
    return out

def normals(v, f): n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(n, f[:, k], c) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def mesh(v, f, cortex=None): v = np.asarray(v, np.float64); f = np.asarray(f, np.int64); return dict(v=v, f=f, n=normals(v, f), c=np.zeros(len(v)) if cortex is None else np.asarray(cortex, np.float64))
def relief(t, b, p, cort_t, cort_b, thin=.0):
    """a solid between two height maps (mm in, dm out)"""
    ok = t - b > thin; H, W = t.shape; X, Y = np.meshgrid((np.arange(W) - W / 2 + .5) * p, (np.arange(H) - H / 2 + .5) * p); near = np.zeros_like(ok); near[1:-1, 1:-1] = ok[1:-1, 1:-1] | ok[:-2, 1:-1] | ok[2:, 1:-1] | ok[1:-1, :-2] | ok[1:-1, 2:]; m = (t + b) / 2; t, b = np.where(ok, t, m), np.where(ok, b, m); q = near[:-1, :-1] & near[1:, :-1] & near[:-1, 1:] & near[1:, 1:] & (ok[:-1, :-1] | ok[1:, :-1] | ok[:-1, 1:] | ok[1:, 1:]); i = np.arange(H * W).reshape(H, W)
    g = ok.astype(np.float64)
    for _ in range(5): g = np.pad(g, 1, "edge"); g = (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:] + 2 * g[1:-1, 1:-1]) / 6
    gy, gx = np.gradient(g); n2_ = np.maximum(gx ** 2 + gy ** 2, 1e-4); rim_ = near & ((~ok) | (g < .5)); st_ = np.where(rim_, np.clip((.5 - g) / n2_, -9, 9), 0); X, Y = X + np.clip(st_ * gx, -2, 2) * p, Y + np.clip(st_ * gy, -2, 2) * p
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1)[q]
    if not len(f): return None
    v = np.concatenate([np.stack([X, Y, t], -1).reshape(-1, 3), np.stack([X, Y, b], -1).reshape(-1, 3)]); f = np.concatenate([f, f[:, ::-1] + H * W]); u, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 4); return mesh(v[u] * .01, np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]), np.concatenate([cort_t.ravel(), cort_b.ravel()])[u])
def ply(f): b = open(f, "rb").read(); h = b.index(b"end_header\n") + 11; t = b[:h].decode(); nv, nf = (int([l for l in t.split("\n") if l.startswith("element " + k)][0].split()[2]) for k in ("vertex", "face")); v = np.frombuffer(b, "<f4", nv * 3, h).reshape(-1, 3).astype(np.float64); f_ = np.frombuffer(b, np.dtype([("n", "u1"), ("i", "<i4", 3)]), nf, h + nv * 12)["i"]; return v, f_
def upright(v):         # lengthways up, the broad side to the camera, thin end on top
    v = v - v.mean(0); _, _, R = np.linalg.svd(v[::7], full_matrices=False); R[2] *= np.sign(np.linalg.det(R)); v = v @ R.T; v -= (v.min(0) + v.max(0)) / 2
    if np.ptp(v[v[:, 0] > np.percentile(v[:, 0], 90), 1]) > np.ptp(v[v[:, 0] < np.percentile(v[:, 0], 10), 1]): v[:, :2] *= -1
    return v
def rot(a, ax): c, s = math.cos(a), math.sin(a); x, y, z = np.asarray(ax, float) / np.linalg.norm(ax); C = 1 - c; M = np.eye(4); M[:3, :3] = [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]]; return M
YA, ZA = (0, 1, 0), (0, 0, 1); UP = np.array(((0, -1, 0, 0), (0, 0, -1, 0), (1, 0, 0, 0), (0, 0, 0, 1)), float)
def move(p): M = np.eye(4); M[:3, 3] = p; return M

def look(eye, at): z = np.asarray(eye, float) - at; z /= np.linalg.norm(z); x = np.cross((0, 0, 1), z); x /= np.linalg.norm(x); return np.stack([x, np.cross(z, x), z]), np.asarray(eye, float)
def shoot(things, eye, lens, key, back=(.0007, .0008, .0011)):
    """things: [(mesh, 4x4 matrix)]; key: where the warm light stands"""
    R, E = look(eye, (0, 0, 0)); V, F, Nn, No, Po, Co, nv = [], [], [], [], [], [], 0
    for i, (m, M) in enumerate(things): V.append(m["v"] @ M[:3, :3].T + M[:3, 3]); Q = M[:3, :3] / np.cbrt(abs(np.linalg.det(M[:3, :3]))); Nn.append(m["n"] @ Q.T); No.append(m["n"]); F.append(m["f"] + nv); Po.append(m["v"]); Co.append(m["c"]); nv += len(m["v"])
    V, F, Nn, No, Po, Co = [np.concatenate(x) for x in (V, F, Nn, No, Po, Co)]; w, h = int(W * SS), int(H * SS); q = (V - E) @ R.T; k = w / 36 * lens; dz = -q[:, 2]; p = np.stack([w / 2 + q[:, 0] / dz * k, h / 2 - q[:, 1] / dz * k, 1 / dz], 1)
    zb, ib, ub, vb = np.zeros((h, w), np.float64), np.full((h, w), -1, np.int64), np.zeros((h, w), np.float32), np.zeros((h, w), np.float32); raster(p, F, w, h, zb, ib, ub, vb); ys, xs = np.nonzero(ib >= 0)
    img = np.zeros((h, w, 3), np.float32); img[:] = back
    if len(ys):
        t = F[ib[ys, xs]]; u, v = ub[ys, xs], vb[ys, xs]; b = np.stack([1 - u - v, u, v], 1); b = b.astype(np.float32); mix = lambda a: (lambda a: (a[t[:, 0]].T * b[:, 0] + a[t[:, 1]].T * b[:, 1] + a[t[:, 2]].T * b[:, 2]).T)(a.astype(np.float32)); P, N, O, M_, c = mix(V), mix(Nn), mix(Po), mix(No), mix(Co); E = E.astype(np.float32); M_ = M_ / (np.linalg.norm(M_, axis=1, keepdims=True) + 1e-6); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; Vd = E - P; Vd /= np.linalg.norm(Vd, axis=1, keepdims=True); N = np.where((N * Vd).sum(1, keepdims=True) < 0, N - 2 * (N * Vd).sum(1, keepdims=True) * Vd * .999, N)
        g = tri(BUMP, O, M_, .55); T1 = np.cross(N, np.float32((0, 0, 1))); T1 /= np.linalg.norm(T1, axis=1, keepdims=True) + 1e-6; T2 = np.cross(N, T1); s = (.38 + 1.1 * c)[:, None]; N = N - s * (g[:, :1] * T1 + g[:, 1:2] * T2); N /= np.linalg.norm(N, axis=1, keepdims=True)
        n1, n2 = tri(SOFT, O, M_, .32), tri(FINE, O, M_, .55); r = lambda x, a, ca, b_, cb: (lambda y: np.float32(ca) * (1 - y) + np.float32(cb) * y)(np.clip((x - a) / (b_ - a), 0, 1)[:, None]); fresh = r(n1, .35, (.034, .034, .035), .70, (.092, .088, .083)) + .55 * r(n2, .62, (0, 0, 0), .80, (.10, .10, .095)); skin = r(n1, .30, (.105, .078, .054), .72, (.25, .205, .155)); c = np.clip(c, 0, 1)[:, None]; al = fresh * (1 - c) + skin * c; ro = (.40 * (1 - c) + .85 * c)[:, 0]
        # what lies in the shade: the same scene seen from the light
        L, Le = look(key, (0, 0, 0)); lq = (V - Le) @ L.T; sc = 1024 / 4.6; lp = np.stack([512 + lq[:, 0] * sc, 512 - lq[:, 1] * sc, 100 + lq[:, 2]], 1); sz, si, su, sv = np.zeros((1024, 1024), np.float64), np.full((1024, 1024), -1, np.int64), np.zeros((1024, 1024), np.float32), np.zeros((1024, 1024), np.float32); raster(lp, F, 1024, 1024, sz, si, su, sv); sz = sz.astype(np.float32); L, Le = L.astype(np.float32), Le.astype(np.float32); pl = (P - Le) @ L.T; sx, sy, d_ = (512 + pl[:, 0] * sc).astype(np.float32), (512 - pl[:, 1] * sc).astype(np.float32), 100 + pl[:, 2]; sh = 0
        for a in range(12): rr = 1.2 + 6.5 * math.sqrt((a + .5) / 12); o = a * 2.39996; sh = sh + (take(sz, sx + rr * math.cos(o), sy + rr * math.sin(o)) < d_ + .035)
        sh = sh / 12
        # and what lies in a hollow
        dm = np.where(ib >= 0, 1 / np.maximum(zb, 1e-6), 0).astype(np.float32); al_ = (ib >= 0).astype(np.float32); ao = np.ones(len(ys), np.float32); small = 4; dq, aq = cv2.resize(dm, (w // small, h // small), interpolation=cv2.INTER_AREA), cv2.resize(al_, (w // small, h // small), interpolation=cv2.INTER_AREA)
        for sg, kk in ((3, 3.0), (9, 2.2), (26, 1.3)): q_ = cv2.GaussianBlur(dq, (0, 0), sg) / np.maximum(cv2.GaussianBlur(aq, (0, 0), sg), .02); m_ = cv2.resize(q_, (w, h), interpolation=cv2.INTER_LINEAR)[ys, xs]; ao *= 1 - np.clip((dm[ys, xs] - m_ + .004) * kk * 2.2, 0, .55)
        out = al * np.float32([.010, .012, .016]) * 1.5 * ao[:, None]
        for pos, e, col, size, shade in ((key, 62.0, (1, .78, .54), .05, sh), ((4.6, 3.2, 1.6), 19.0, (.55, .74, 1), .04, ao), ((1.5, -4, -3.8), 3.0, (1, .62, .38), .4, ao)):
            l = np.float32(pos) - P; d2 = (l * l).sum(1); l /= np.sqrt(d2)[:, None]; nl = np.clip(((N * l).sum(1) + size) / (1 + size), 0, 1); hh = l + Vd; hh /= np.linalg.norm(hh, axis=1, keepdims=True); nh, vh, nv_ = np.clip((N * hh).sum(1), 0, 1), np.clip((Vd * hh).sum(1), 0, 1), np.clip((N * Vd).sum(1), .02, 1); a2 = np.clip(ro + size * .4, 0, 1) ** 4; G = a2 / (np.pi * (nh * nh * (a2 - 1) + 1) ** 2); Fr = .045 + .955 * (1 - vh) ** 5; kv = (ro + 1) ** 2 / 8; vis = 1 / (4 * (nv_ * (1 - kv) + kv) * (np.clip(nl, .02, 1) * (1 - kv) + kv)); out += ((al / np.pi + (G * Fr * vis)[:, None]) * (nl * e / d2 * shade * (.4 + .6 * ao))[:, None] * np.float32(col) * 4.2)
        img[ys, xs] = out
    img = cv2.resize(np.minimum(img, 6), (W, H), interpolation=cv2.INTER_AREA); a = cv2.resize((ib >= 0).astype(np.float32), (W, H), interpolation=cv2.INTER_AREA); img = img + .10 * cv2.GaussianBlur(np.maximum(img - .5, 0), (0, 0), 9); x = (1 - np.exp(-1.35 * img)) ** 1.22; return np.clip(np.clip(x, 0, 1) ** (1 / 2.2) * 255, 0, 255).astype(np.uint8)

if MODE == "making":
    Z = np.load(f"{D}/axe.npz"); TT, BB, P_, side = Z["top"], Z["bot"], float(Z["p"]), Z["side"]; K = len(TT); st = json.load(open(f"{D}/strikes.json"))[:K - 1]; ct, cb = Z["ctop"], Z["cbot"]; r_ = np.random.default_rng(3)
    stage = [relief(TT[k], BB[k], P_, (np.abs(TT[k] - ct) < .05), (np.abs(BB[k] - cb) < .05)) for k in range(K)]; chips = []
    for k in range(1, K):
        t = side[k - 1] == "t"; o0 = np.zeros_like(ct); c = relief(TT[k - 1], np.where(TT[k - 1] - TT[k] > .25, np.maximum(TT[k], BB[k - 1]), TT[k - 1]), P_, (np.abs(TT[k - 1] - ct) < .05), o0, .25) if t else relief(np.where(BB[k] - BB[k - 1] > .25, np.minimum(BB[k], TT[k - 1]), BB[k - 1]), BB[k - 1], P_, o0, (np.abs(BB[k - 1] - cb) < .05), .25)
        if c is None: chips.append(None); continue
        ce = c["v"].mean(0); c["v"] = c["v"] - ce; ou = np.array((ce[0] * .5, ce[1] * 1.3, .9 if t else -.9)); chips.append((c, ce, ou / np.linalg.norm(ou), r_.normal(0, 1, 3), r_.uniform(5, 13)))
    bit = mesh([(0, 0, .02), (.022, 0, -.01), (-.012, .018, -.01), (-.012, -.018, -.008)], [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)]); bits = [(k, r_.normal(0, 1, 3), r_.uniform(.25, 1.5), r_.normal(0, .25, 3)) for k in range(len(chips)) for j in range(22)]; runs = [0] + [k for k in range(1, K - 1) if side[k] != side[k - 1]]
    def turn(t): return sum(math.pi * sm((t - (st[k] - .36)) / .30) for k in runs[1:])          # it is turned over just before the next run
    def world(t): jolt = sum(math.exp(-(t - s) * 16) * math.sin((t - s) * 60) for s in st if 0 <= t - s < .5); return rot(math.radians(-16 + 3 * math.sin(t * .5)), YA) @ rot(math.radians(-22 + 26 * t / SEC) + turn(t) + .02 * jolt, ZA) @ UP
    def frame(i):
        t = i / FPS; k = sum(s <= t for s in st); L = [(stage[k], world(t))]; fall = np.array((0, 0, -13.0))
        for j, c in enumerate(chips):
            u = t - st[j]
            if c and 0 <= u < .9: Q = world(st[j]); v = Q[:3, :3] @ c[2] * 3.4 + (0, 0, .6); R3 = np.eye(4); R3[:3, :3] = Q[:3, :3]; L.append((c[0], move((Q @ [*c[1], 1])[:3] + v * u + fall * u * u) @ rot(c[4] * u, c[3]) @ R3))
        for j, d, s, p in bits:
            u = t - st[j]; c = chips[j]
            if c and 0 <= u < .6: Q = world(st[j]); L.append((bit, move((Q @ [*(c[1] + p), 1])[:3] + (Q[:3, :3] @ c[2] * 3 + d * 1.6) * u * 1.5 + fall * u * u) @ rot(u * 30, d) @ np.diag([s * .6, s * .35, s * .6, 1.0])))
        return shoot(L, (0, -11.4 + 1.6 * t / SEC, .5), 105, (-4.2, -2.6, 4.2))
else:
    fs = sorted(glob.glob(f"{D}/a/arch/scans/handaxes/*.ply")); fs = [f for f in fs if "593" in f] if MODE == "real" else fs; objs = []; HOLD = opt("--hold", .5)
    for f in fs: v, t = ply(f); v = upright(v) * .01; v = v * (1.0 if MODE == "real" else 1.55 / np.ptp(v[:, 0])); objs.append(mesh(v, t))
    def frame(i):
        t = i / FPS; u = t / SEC
        if MODE == "real": a = math.radians(200 - 95 * u); return shoot([(objs[0], rot(math.radians(-10), YA) @ rot(math.radians(-38 + 100 * u), ZA) @ UP)], (0, -10.6, .5), 150, (4.6 * math.cos(a), 1.0 - 3.2 * u, 3.0 + 1.6 * math.sin(a * .7)))
        return shoot([(objs[min(len(objs) - 1, int(t / HOLD))], rot(math.radians(-14 + 26 * u), ZA) @ UP)], (0, -10.6, .5), 105, (-4.2, -2.6, 4.2))
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); n = int(round(SEC * FPS)); todo = [int(x) for x in ONLY.split(",")] if ONLY else [i for i in range(n) if i % PART[1] == PART[0]]; t0 = time.time()
    for q, i in enumerate(todo):
        f = f"{OUT}/{i:04d}.png"
        if os.path.exists(f) and not ONLY: continue
        cv2.imwrite(f + ".tmp.png", frame(i)[..., ::-1]); os.replace(f + ".tmp.png", f)
        if q % 20 == 0 or ONLY: print("DONE", i, "%.1f s" % (time.time() - t0), flush=True)
