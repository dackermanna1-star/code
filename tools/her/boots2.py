"""Boot upper to clean quads, creased at the ankle, lined, with zip, seams, bound top edge."""
import pickle, time; from cloth import *; from trim_j import Surf, ribbon, puller, loop, sm1, slab, nrm, resample; from boots import TOP, YC, zs
def crease(p, n):
    """leather buckles where the ankle bends: a few soft folds in front and behind, plus slouch below the calf"""
    z, x, y = p[:, 2], p[:, 0], p[:, 1] - YC; o = np.zeros(len(p)); rng = np.random.default_rng(8)
    for zc, a, w, tilt, side in [(.118, .0022, .0085, .55, 1), (.139, .0026, .0090, .42, 1), (.161, .0020, .0095, .25, 1), (.188, .0013, .011, .1, 1), (.150, .0018, .009, -.35, -1), (.176, .0016, .010, -.2, -1), (.225, .0010, .013, .12, 1), (.262, .0008, .015, -.15, -1), (.30, .0006, .016, .1, 1)]:
        d = z - zc - tilt * (x - .03) - .006 * np.sin(y * 55 + zc * 90); f = sm(-.02, .035, (x - .010) * side); o += a * f * (np.exp(-(d / w) ** 2) - .7 * np.exp(-((d - w * 1.25) / (w * .8)) ** 2))
    v = .10; q = sm(.075, .092, x) * sm(.125, .105, x) * sm(.02, .045, z - 0); o += .0010 * q * np.sin((x - .098) * 420) * sm(-.03, 0, -abs(y))
    return p + n * o[:, None]
if __name__ == '__main__':
    t = time.time(); d = pickle.load(open('../boot_raw.pkl', 'rb')); v, f = d['up']; v, f = clip(v, f, v[:, 2] - (TOP - .0035 + .010 * (v[:, 0] - .02) / .05 * .5)); V, Q = remesh(v, f, 3400); n = fnorm(V, Q); c = V.mean(0)
    if (((V - np.array([.02, YC, 0]) * [1, 1, 0] - [0, 0, 1] * V) * n * [1, 1, 0]).sum(1)).mean() < 0: Q = [q[::-1] for q in Q]; n = -n
    from subd import subdivide; V = crease(V, n); S = Surf(V, Q); P = [(V, Q, None, 'leather')]
    L = loop(Q, V)[0]; e = sm1(V[L], 3); 
    # lining: a turned-in rim
    k = len(L); C = np.array([e[:, 0].mean(), e[:, 1].mean(), 0]); rows = [V[L]]
    for dz, dr in ((.0016, .0010), (.0014, .0032), (-.004, .0042), (-.030, .0050), (-.060, .0062)):
        o = V[L] - C; o[:, 2] = 0; r_ = np.linalg.norm(o, axis=1, keepdims=True); rows.append(np.c_[(C + o * (1 - dr / r_))[:, :2], V[L][:, 2] + dz])
    v = np.vstack(rows); f = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(5) for j in range(k)]; m = fnorm(v, f)[k:2 * k, 2].mean(); P.append((v, f if m > 0 else [q[::-1] for q in f], None, 'lining'))
    B_ = sm1(np.vstack([e, e[:2]]), 3) - [0, 0, .006]; P.append((*ribbon(S, B_, .012, .0006, 60, 4, .0006), 'seam'))
    # inner zip up to the top, back seam, vamp seam round the ankle, side seam outside
    pth = [S.at(np.array([.012, YC - .09, z]))[0] for z in np.linspace(.118, TOP - .010, 40)]; pth = sm1(np.array(pth), 5); P.append((*ribbon(S, pth, .020, .0006, 60, 5, .0004), 'seam')); P.append((*ribbon(S, pth, .0080, .0016, 90, 5, .0004), 'zip')); c, N = S.at(pth[-2]); P += puller(c + N * .0016, N, nrm(pth[-3] - pth[-1]), .024)
    pth = [S.at(np.array([-.12, YC, z]))[0] for z in np.linspace(.095, TOP - .012, 40)]; P.append((*ribbon(S, sm1(np.array(pth), 5), .008, .0004, 60, 5, .0005), 'seam'))
    pth = []
    for a in np.linspace(-1.9, 1.9, 40): h = S.b.ray_cast(Vector((.052 + .015 * np.cos(a), YC, .062 + .018 * np.cos(a))), Vector(nrm(np.array([np.cos(a) * .7, np.sin(a), .62 * np.cos(a)]))), .2); pth += [np.array(h[0])] if h[0] is not None else []
    P.append((*ribbon(S, sm1(np.array(pth), 6), .008, .0004, 60, 5, .0004), 'seam'))
    pth = [S.at(np.array([.012, YC + .09, z]))[0] for z in np.linspace(.12, TOP - .012, 40)]; P.append((*ribbon(S, sm1(np.array(pth), 5), .008, .0004, 60, 5, .0004), 'seam'))
    v, f = d['sole']; n = fnorm(v, f); c = v.mean(0); f = f if ((v - c) * n).sum() > 0 else [q[::-1] for q in f]; P.append((v, f, None, 'sole')); v, f = d['heel']; n = fnorm(v, f); f = f if ((v - v.mean(0)) * n).sum() > 0 else [q[::-1] for q in f]; P.append((v, f, None, 'heel'))
    print('boot', sum(len(p[0]) for p in P), sum(len(p[1]) for p in P), round(time.time() - t, 1)); out = {'parts': P}
    for m in set(p[3] for p in P):
        o, A_, b = [], [], 0
        for p in P:
            if p[3] == m: A_.append(p[0]); o += [[i + b for i in q] for q in p[1]]; b += len(p[0])
        out[m] = (np.vstack(A_), o)
    pickle.dump(out, open('../boot.pkl', 'wb'))
