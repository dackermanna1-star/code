"""A cobble becomes a hand axe. The axe is a real scan (Ma'ayan Barukh, in the Hula valley); every scar on it is a flake somebody struck off, so the flakes are put back, one by one.

A hand axe lies flat, so it is two reliefs, a top and a bottom. The scars are found on the scan, and each one owns the stone that used to lie above it.
usage: axe.py SCAN.ply OUT.npz        -> stages for axe3d.py
"""
import sys, numpy as np, cv2
def ply(f):
    b = open(f, "rb").read(); h = b.index(b"end_header\n") + 11; t = b[:h].decode(); nv, nf = (int([l for l in t.split("\n") if l.startswith("element " + k)][0].split()[2]) for k in ("vertex", "face")); v = np.frombuffer(b, "<f4", nv * 3, h).reshape(-1, 3); f_ = np.frombuffer(b, np.dtype([("n", "u1"), ("i", "<i4", 3)]), nf, h + nv * 12)["i"]; return v.astype(np.float64), f_
V, T = ply(sys.argv[1]); V = V - V.mean(0); _, _, R = np.linalg.svd(V[::7], full_matrices=False); R[2] *= np.sign(np.linalg.det(R)); V = V @ R.T; V -= (V.min(0) + V.max(0)) / 2           # x: length, y: width, z: thickness (mm)
if np.ptp(V[V[:, 0] > np.percentile(V[:, 0], 90), 1]) > np.ptp(V[V[:, 0] < np.percentile(V[:, 0], 10), 1]): V[:, :2] *= -1             # point towards +x
P = .5; W, H = int((np.ptp(V[:, 0]) * 1.42) / P) // 2 * 2, int((np.ptp(V[:, 1]) * 1.50) / P) // 2 * 2; X, Y = np.meshgrid((np.arange(W) - W / 2 + .5) * P, (np.arange(H) - H / 2 + .5) * P)
top, bot = np.full((H, W), -1e9), np.full((H, W), 1e9)
# relief maps: sample every triangle densely
A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; k = 5
for i in range(k + 1):
    for j in range(k + 1 - i): p = (A * i + B * j + C * (k - i - j)) / k; x, y = np.clip((p[:, 0] / P + W / 2).astype(int), 0, W - 1), np.clip((p[:, 1] / P + H / 2).astype(int), 0, H - 1); np.maximum.at(top, (y, x), p[:, 2]); np.minimum.at(bot, (y, x), p[:, 2])
ins = top > -1e8; ins = cv2.morphologyEx(ins.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(bool); fill = lambda z, ok: cv2.inpaint(((np.clip(z, -60, 60) + 60) / 120 * 65535).astype(np.uint16), ((~ok) & ins).astype(np.uint8), 3, cv2.INPAINT_NS).astype(np.float64) / 65535 * 120 - 60
top = np.where(ins & (top < -1e8), fill(top, top > -1e8), top); bot = np.where(ins & (bot > 1e8), fill(bot, bot < 1e8), bot); print("size mm", np.ptp(V, 0).round(1), "grid", W, H, "area", ins.mean().round(3))
def outside(z, o):          # carry the edge outwards, and close the two faces against each other
    d, lab = cv2.distanceTransformWithLabels((~ins).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); val = np.zeros(lab.max() + 1); val[lab[ins]] = z[ins]; val2 = np.zeros(lab.max() + 1); val2[lab[ins]] = o[ins]; return np.where(ins, z, (val[lab] + val2[lab]) / 2), d * P
t0, d = outside(top, bot); b0, _ = outside(np.where(ins, bot, 0), np.where(ins, top, 0)); mid = cv2.GaussianBlur(np.where(ins, (top + bot) / 2, (t0 + b0) / 2), (0, 0), 7); k = np.clip(d / 3, 0, 1); top = np.where(ins, top, t0 * (1 - k) + mid * k - 1.25 * d); bot = np.where(ins, bot, b0 * (1 - k) + mid * k + 1.25 * d)          # beyond the edge the two faces cross: no stone
# the cobble it came from: round, river-worn, a little bigger every way
r = np.random.default_rng(5); n = lambda lo, hi, s: (lambda q: q / q.std())(np.fft.irfft2(np.fft.rfft2(np.random.default_rng(s).normal(size=(H, W))) * (lambda k: np.where((k > 0), np.maximum(k, lo) ** -2.2 * np.exp(-(k / hi) ** 4), 0))(np.hypot(np.fft.fftfreq(H)[:, None] * W, np.fft.rfftfreq(W) * W)), s=(H, W)))
ax, ay, az = np.ptp(V[:, 0]) * .60, np.ptp(V[:, 1]) * .64, np.ptp(V[:, 2]) * .64; q = (np.abs(X + 4) / ax) ** 2.35 + (np.abs(Y) / ay) ** 2.35 + .06 * n(2, 7, 8); cz = az * np.clip(1 - q, 0, None) ** .5; ctop = cz + .9 * n(3, 30, 6) + .22 * n(30, 200, 7) - 3 * (q > 1); cbot = -cz * .97 + .9 * n(3, 30, 9) + .22 * n(30, 200, 10) + 3 * (q > 1); ctop = np.where(q < 1, np.maximum(ctop, np.where(ins, top + .8, -99)), ctop); cbot = np.where(q < 1, np.minimum(cbot, np.where(ins, bot - .8, 99)), cbot)
# scars: basins between the ridges of the scan
def scars(z, want, seed):
    s = cv2.GaussianBlur(z, (0, 0), 3.0); gx, gy = cv2.Sobel(s, cv2.CV_64F, 1, 0, scale=.125 / P), cv2.Sobel(s, cv2.CV_64F, 0, 1, scale=.125 / P); N = np.stack([-gx, -gy, np.ones_like(gx)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); e = sum(cv2.GaussianBlur(np.abs(cv2.Laplacian(N[..., c], cv2.CV_64F, ksize=5)), (0, 0), 1.5) for c in range(3)); e = np.where(ins, e, 0)
    ed = (e > np.percentile(e[ins], 72)).astype(np.uint8); dist = cv2.distanceTransform(((ed == 0) & ins).astype(np.uint8), cv2.DIST_L2, 5); pk = []; dd = dist.copy()
    while len(pk) < want:
        y, x = np.unravel_index(dd.argmax(), dd.shape); m = dd[y, x]
        if m < 5: break
        pk.append((x, y, m)); cv2.circle(dd, (int(x), int(y)), int(max(m * 1.7, 26)), 0, -1)
    mk = np.zeros((H, W), np.int32); [cv2.circle(mk, (int(x), int(y)), int(max(3, m * .6)), i + 2, -1) for i, (x, y, m) in enumerate(pk)]; mk[~cv2.dilate(ins.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)] = 1; g = np.clip(e / np.percentile(e[ins], 97) * 255, 0, 255).astype(np.uint8); cv2.watershed(np.repeat(g[..., None], 3, 2), mk); lab = np.where(mk > 1, mk - 1, 0); lab[~ins] = 0; _, l2 = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); v = np.zeros(l2.max() + 1, int); v[l2[lab > 0]] = lab[lab > 0]; return v[l2], len(pk)
Lt, nt = scars(top, 15, 1); Lb, nb = scars(-bot, 14, 2); print("scars", nt, nb)
def bowl(z, lab, i, sg):          # the scar runs on beyond its edge, curving up: that is what the flake left before its neighbours went
    own = lab == i; d, l = cv2.distanceTransformWithLabels((~own).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); val = np.zeros(l.max() + 1); val[l[own]] = z[own]; d = d * P; e = cv2.GaussianBlur(val[l], (0, 0), 9); w = np.clip(d / 5, 0, 1) ** .7; return np.where(own, z, val[l] * (1 - w) + e * w + sg * (.42 * d + .012 * d ** 2))
area = lambda L, i: (L == i).sum(); reach = lambda L, i: np.abs(Y[L == i]).max()
ot = sorted(range(1, nt + 1), key=lambda i: -area(Lt, i) + 4000 * r.random()); ob = sorted(range(1, nb + 1), key=lambda i: -area(Lb, i) + 4000 * r.random()); order = []           # a run on one face, turn it over, a run on the other
for a, b in ((4, 4), (4, 4), (4, 3), (9, 9)): order += [("t", i) for i in ot[:a]] + [("b", i) for i in ob[:b]]; ot, ob = ot[a:], ob[b:]
ct, cb = ctop.copy(), cbot.copy(); TT, BB, who, side = [ct.copy()], [cb.copy()], [], []; got = {"t": [], "b": []}
for f, i in order:
    if f == "t": ct = np.minimum(ct, bowl(top, Lt, i, 1)); got["t"].append(i)
    else: cb = np.maximum(cb, bowl(bot, Lb, i, -1)); got["b"].append(i)
    ct = np.maximum(ct, np.where(ins, top, -99)); cb = np.minimum(cb, np.where(ins, bot, 99)); TT.append(ct.copy()); BB.append(cb.copy()); side.append(f)
t, b = TT[-1], BB[-1]; print("stages", len(TT), "volume cm3", [round(float(np.clip(a - c, 0, None).sum() * P * P / 1000)) for a, c in zip(TT, BB)], "left over the scan, mm", np.abs((t - top)[ins]).mean().round(3), np.abs((b - bot)[ins]).mean().round(3))
np.savez_compressed(sys.argv[2], top=np.float32(TT), bot=np.float32(BB), side=np.array(side), p=P, ctop=np.float32(ctop), cbot=np.float32(cbot), V=np.float32(V), T=T.astype(np.int32))
sh = []
for k in np.linspace(0, len(TT) - 1, 8).round().astype(int):
    for z, sg in ((TT[k], 1), (BB[k], -1)): gx, gy = np.gradient(cv2.GaussianBlur(z * sg, (0, 0), 1), P)[::-1]; l = np.clip((.55 * -gx + -.55 * gy * -1 + .65) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1); l = np.where(TT[k] - BB[k] > 0, l, 0); sh.append((l * 255).astype(np.uint8))
cv2.imwrite(sys.argv[2] + ".jpg", np.vstack([np.hstack(sh[i:i + 4]) for i in range(0, 16, 4)]))
