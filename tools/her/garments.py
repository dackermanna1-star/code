"""Crop top, pleated skirt, tights with opaque shorts."""
import pickle; from cloth import *; from jacket import largest, mirror; from subd import subdivide
WZ, HZ, NP = 1.118, .742, 28         # waistband top, hem, number of pleats
def top():
    D, lo, h = sdf_torso(); X, Y, Z = grid(D, lo, h); full = np.concatenate([D[:, :5:-1], D[:, 5:]], 1)      # mirror so smoothing is right on the centre line
    S = gaussian_filter(full, 3.2)[:, -D.shape[1]:]; S2 = gaussian_filter(full, 1.6)[:, -D.shape[1]:]; k = sm(1.335, 1.375, Z); u = S * (1 - k) + S2 * k; v, f = mc(u - (.0065 * (1 - k) + .0035 * k), lo, h)
    v, f = clip(v, f, -v[:, 1]); v, f = clip(v, f, 1.214 + .004 * np.cos(v[:, 1] * 20) - v[:, 2] + 1e-5); a = np.abs(v[:, 1])
    v, f = clip(v, f, np.where(v[:, 0] > .02, v[:, 2] - np.interp(a, [0, .03, .055, .070, .078], [1.352, 1.358, 1.378, 1.41, 1.60]), v[:, 2] - np.interp(a, [0, .04, .065, .078, .084], [1.39, 1.395, 1.42, 1.46, 1.60]))); a = np.abs(v[:, 1])
    v, f = clip(v, f, a - np.interp(v[:, 2], [1.22, 1.30, 1.335, 1.37, 1.40, 1.46], [.150, .149, .136, .120, .113, .112])); v, f = largest(v, f); V, Q = remesh(v, f, 1500); V, Q = mirror(V, Q); return edge(V, Q), Q
def edge(v, q, k=8):      # calm the cut edges
    from trim_j import loop; v = v.copy()
    for L in loop(q, v):
        L = np.array(L)
        for _ in range(k): v[L] = v[L] * .4 + (v[np.roll(L, 1)] + v[np.roll(L, -1)]) * .3
    return v
def hull(z):
    r = rest()['r'][:NB]; s = r[(np.abs(r[:, 2] - z) < .014) & (np.abs(r[:, 1]) < .205)]; from scipy.spatial import ConvexHull; h = s[ConvexHull(s[:, :2]).vertices, :2]; return h
def radial(h, c, th):
    d = np.stack([np.cos(th), np.sin(th)], 1); R = np.zeros(len(th)); a = h - c; b = np.roll(a, -1, 0)
    for i, u in enumerate(d):
        den = u[0] * (b - a)[:, 1] - u[1] * (b - a)[:, 0]; t = (a[:, 0] * (b - a)[:, 1] - a[:, 1] * (b - a)[:, 0]) / np.where(abs(den) < 1e-9, 1e-9, den); s = (a[:, 0] * u[1] - a[:, 1] * u[0]) / np.where(abs(den) < 1e-9, 1e-9, den); m = (t > 0) & (s >= -1e-6) & (s <= 1 + 1e-6); R[i] = t[m].max(initial=0)
    return R
def skirt(rows=16):
    rng = np.random.default_rng(5); C = np.array([.042, 0.]); zs_ = np.linspace(WZ - .036, HZ, rows); TH = np.linspace(-np.pi, np.pi, 181)[:-1]; env = np.zeros(180); prev = None
    # profile of one knife pleat: position along the period, 0..1 deep; crease points doubled so they stay sharp
    seg = [(0, 0), (.30, .02), (.62, .03), (.93, 0), (.955, .10), (.93, .42), (.66, .52), (.44, .60), (.415, .78), (.44, .96), (.72, 1.), (.97, .98)]
    V, UV = [], []; Rz = {}
    zz = np.linspace(WZ, HZ, 40); H = []
    for z in zz:
        R = radial(hull(max(z, .80)), C, TH); R = np.array([np.convolve(np.r_[R[-6:], R, R[:6]], np.ones(13) / 13, 'valid')])[0]; env = np.maximum(R, env - .0) if len(H) else R; H.append(env.copy())
    H = np.array(H); jit = rng.normal(0, 1, (NP, 4))
    for i, z in enumerate(zs_):
        t = i / (rows - 1); k = np.interp(z, zz[::-1], np.arange(len(zz))[::-1]); R0 = H[int(k)]; fl = .0060 + .030 * t ** 1.15; row = []
        for p in range(NP):
            for (s, d) in seg:
                op = sm(.12, 1., t); sag = jit[p, 0] * .0035 * op; ps = s + (s - .5) * 0; 
                # pressed flat at the band; towards the hem the folds breathe: overlap shrinks, depth grows
                q = p + .5 + (ps - .5) * (1 + .30 * (1 - op)) + jit[p, 1] * .05 * op; th = -np.pi + 2 * np.pi * q / NP; dep = (.0036 + .0125 * op * (1 + .22 * jit[p, 2])) * d
                r_ = np.interp(((th + np.pi) % (2 * np.pi)), TH + np.pi, R0, period=2 * np.pi) + fl - dep + .0035 * op * np.sin(th * 5 + .7) + sag; row.append([C[0] + r_ * np.cos(th), r_ * np.sin(th), z + .003 * op * jit[p, 3]])
        V.append(row)
    V = np.array(V); n = V.shape[1]; v = V.reshape(-1, 3); f = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(rows - 1) for j in range(n)]
    f = [q[::-1] for q in f]; ar = np.tile(np.cumsum(np.r_[0, np.linalg.norm(np.diff(V[3], axis=0), axis=1)]), rows); uv = np.c_[ar, v[:, 2]]        # cloth coordinates in metres, for the weave and the check
    return v, f, uv, n
def band(z0, z1, out, thick, m=120, src=None, bulge=.0):
    """a belt round her: outer face, rolled edges, inner face"""
    C = np.array([.042, 0.]); TH = np.linspace(-np.pi, np.pi, m, endpoint=False); prof = [(0, -.0008), (.0, 0), (.06, .0010), (.5, .0012 + bulge), (.94, .0010), (1., 0), (1., -.0008), (.97, -thick), (.03, -thick), (0, -.0008)]; V = []
    for (t, e) in prof[:-1]: z = z1 + (z0 - z1) * t; R = radial(hull(z), C, TH); R = np.convolve(np.r_[R[-5:], R, R[:5]], np.ones(11) / 11, 'valid') + out + e; V.append(np.c_[C[0] + R * np.cos(TH), R * np.sin(TH), np.full(m, z)])
    k = len(V); v = np.vstack(V); f = [[a * m + j, a * m + (j + 1) % m, ((a + 1) % k) * m + (j + 1) % m, ((a + 1) % k) * m + j] for a in range(k) for j in range(m)]; return v, f
def fix(v, f, c=None):     # outward faces
    v = np.asarray(v); n = fnorm(v, f); c = v.mean(0) if c is None else c; return (v, f) if (((v - c) * n).sum(1)).mean() > 0 else (v, [list(q)[::-1] for q in f])
def tights():
    d = rest(); r = d['r']; ks = [k for k, g in enumerate(FG) if g == 'body' and all(.40 < r[i, 2] < 1.10 and abs(r[i, 1]) < .30 for i in F[k])]; W = d['W']; arm = [d['o'].index(n) for n in d['o'] if n.split('.')[0] in ('lowerarm01', 'lowerarm02', 'wrist') or n.startswith(('finger', 'metac'))]; ks = [k for k in ks if W[F[k]][:, arm].sum() < .01]
    fs = [F[k] for k in ks]; u = sorted({i for q in fs for i in q}); m = {a: i for i, a in enumerate(u)}; fs = [[m[a] for a in q] for q in fs]; v = r[u]; hip = sm(.86, .93, v[:, 2]); v2 = lap(v, fs, 14, .6, hip * sm(1.10, 1.05, v[:, 2])); v2 = v2 + fnorm(v2, fs) * (.0012 + .0022 * sm(.865, .872, v2[:, 2]))[:, None]; S, q = subdivide(len(v2), fs); return S @ v2, q
if __name__ == '__main__':
    import time; t = time.time(); out = {}; out['top'] = top(); v, f, uv, n = skirt(); out['skirt'] = (v, f, uv, n); out['band'] = fix(*band(WZ - .039, WZ, .0072, .0022)); out['tights'] = tights()
    print({k: (len(a[0]), len(a[1])) for k, a in out.items()}, round(time.time() - t, 1)); pickle.dump(out, open('../garments.pkl', 'wb'))
