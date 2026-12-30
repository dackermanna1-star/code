"""The newspaper photo: turn the smooth round thing into a scored, clove-studded ham on the bone."""
import cv2, numpy as np, sys
R = __file__.rsplit('/t/', 1)[0]
def fix(a):
    h, w = a.shape[:2]; k = w / 800.; g = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2GRAY); P = lambda *q: np.array([[int(x * k), int(y * k)] for x, y in q], np.int32)
    S = 4; big = cv2.resize(g, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC) if k < 1.5 else g; S = S if k < 1.5 else 1; K = k * S; Q = lambda *q: np.array([[int(x * K), int(y * K)] for x, y in q], np.int32); A = cv2.LINE_AA; T = lambda v: max(1, int(round(v * K)))
    ham = np.zeros_like(big); c = (int(421 * K), int(434 * K)); cv2.ellipse(ham, c, (int(101 * K), int(86 * K)), -14, 0, 360, 255, -1, A)
    hand = np.zeros_like(big); cv2.fillPoly(hand, [Q((384, 478), (404, 472), (424, 474), (440, 470), (466, 470), (482, 490), (478, 508), (464, 524), (440, 538), (404, 536), (384, 540), (372, 512))], 255, A); cv2.fillPoly(hand, [Q((526, 402), (560, 410), (560, 480), (528, 490), (522, 450))], 255, A)
    m = (ham.astype(np.float32) / 255) * (1 - hand.astype(np.float32) / 255); o = big.astype(np.float32); yy, xx = np.mgrid[0:big.shape[0], 0:big.shape[1]].astype(np.float32) / K; u, v = (xx - 421) / 101, (yy - 434) / 84
    base = 150 - 62 * np.clip(u * .55 + v * .8, -.6, 1) - 20 * np.clip(np.hypot(u, v) - .75, 0, 1) * 4; base += 36 * np.exp(-((u + .35) ** 2 + (v + .48) ** 2) / .06); L = base.astype(np.float32); ln = np.zeros_like(big)
    for i in range(-6, 7):                                                   # scoring follows the round of the meat
        for s in (1, -1):
            t = np.linspace(-1.15, 1.15, 60); r = i * .24; X, Y = r + s * .62 * t, t * .95; q = X * X + Y * Y < 1.02; X, Y = X[q], Y[q]; f = 1.02 - .16 * (X ** 2 + Y ** 2); cv2.polylines(ln, [np.stack([(421 + 101 * X * f) * K, (434 + 84 * Y * f) * K], 1).astype(np.int32)], False, 255, T(1.9), A)
    L = L * (1 - ln / 255. * .72)
    for i in range(-6, 7):
        for j in range(-6, 7):
            X, Y = (i + (j % 2) * .5) * .24 * 1., j * .184; f = 1 - .16 * (X ** 2 + Y ** 2)
            if X * X + Y * Y < .8: L = L if False else L; cv2.circle(L, (int((421 + 101 * X * f) * K), int((434 + 84 * Y * f) * K)), T(2.7), 28., -1, A)
    o = o * (1 - m) + L * m; o = np.clip(o, 0, 255).astype(np.uint8)
    e = cv2.morphologyEx((m > .5).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((T(3.2), T(3.2)), np.uint8)); o[(e > 0) & (hand < 128)] = 24
    bone = Q((500, 372), (518, 352), (520, 334), (536, 330), (544, 342), (558, 344), (562, 358), (550, 368), (536, 368), (518, 390)); cv2.fillPoly(o, [bone], 236, A); cv2.polylines(o, [bone], True, 22, T(3), A); cv2.polylines(o, [Q((494, 366), (508, 376), (522, 394))], False, 22, T(3), A)
    o = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA); n = cv2.GaussianBlur(np.random.RandomState(1).randn(h, w).astype(np.float32), (0, 0), max(.6, k * .5)) * 9; mm = cv2.resize(m, (w, h)); o = np.clip(o + n * mm, 0, 255).astype(np.uint8); r = a.copy(); r[..., :3] = o[..., None]; return r
if __name__ == '__main__': f, t = sys.argv[1:3]; cv2.imwrite(t, fix(cv2.imread(f, -1)))
