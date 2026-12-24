"""Strand atlas: 8 locks side by side (u) running root (v=0) to tip (v=1). R tone of each strand, G depth in the lock, B along-strand gloss jitter, A coverage."""
import numpy as np, cv2, sys
W, H, N, SS = 1024, 2048, 8, 3; rng = np.random.default_rng(11)
def lock(w, h, kind):
    a = np.zeros((h, w), np.float32); tone = np.zeros((h, w), np.float32); dep = np.zeros((h, w), np.float32); t = np.linspace(0, 1, 60)
    n = (150, 135, 120, 110, 80, 60, 26, 12)[kind]; wid = (1.0, 1.0, 1.0, 1.0, 1.0, .95, .8, .7)[kind]; order = np.sort(rng.random(n))
    cl = rng.uniform(.18, .82, 5)     # the lock gathers into a few points towards the tip
    for d in order:
        x0 = rng.uniform(.05, .95); g = cl[np.argmin(abs(cl - x0))]; pull = rng.uniform(.35, .95) * (.62 if kind < 4 else .8); end = rng.uniform(.80, 1.02) if rng.random() < .7 else rng.uniform(.45, .9)
        x = x0 + (g - x0) * pull * t ** 1.6 + .030 * np.sin(t * rng.uniform(3, 9) + rng.uniform(0, 6)) * t + .010 * np.sin(t * rng.uniform(14, 30) + rng.uniform(0, 6)); x = np.clip(x, .015, .985)
        y0 = rng.uniform(0, .035); y = y0 + t * (end - y0); tv = rng.normal(.5, .19); th = max(1, int(round(rng.choice([1, 1, 2, 2, 3]) * SS * wid * .62)))
        P = np.stack([x * w, y * h], 1); 
        for i in range(len(t) - 1):
            k = 1 if t[i] < .75 else (1 - t[i]) / .25; q = max(1, int(round(th * (.35 + .65 * k))))
            p0, p1 = tuple(np.round(P[i] * 8).astype(int)), tuple(np.round(P[i + 1] * 8).astype(int))
            cv2.line(a, p0, p1, 1., q, cv2.LINE_AA, 3); cv2.line(tone, p0, p1, float(np.clip(tv + .05 * np.sin(t[i] * 9 + d * 40), 0, 1)), q, cv2.LINE_8, 3); cv2.line(dep, p0, p1, float(d), q, cv2.LINE_8, 3)
    return a, tone, dep
if __name__ == '__main__':
    out = np.zeros((H, W, 4), np.float32); w = W // N
    for k in range(N):
        a, t, d = lock(w * SS, H * SS // 2, k); a = cv2.resize(a, (w, H), interpolation=cv2.INTER_AREA); m = cv2.resize((t > 0).astype(np.float32), (w, H), interpolation=cv2.INTER_AREA) + 1e-4
        T = cv2.resize(t, (w, H), interpolation=cv2.INTER_AREA) / m; D = cv2.resize(d, (w, H), interpolation=cv2.INTER_AREA) / m
        # bleed tone outwards so mips do not darken the edges
        for ch, X in ((0, T), (1, D)):
            f = X.copy(); mm = (m > .02).astype(np.float32); fb = cv2.GaussianBlur(f * mm, (0, 0), 5) / (cv2.GaussianBlur(mm, (0, 0), 5) + 1e-3); out[:, k * w:(k + 1) * w, ch] = np.where(m > .02, f, fb)
        out[:, k * w:(k + 1) * w, 2] = np.clip(.5 + cv2.GaussianBlur(rng.normal(0, 1, (H, w)).astype(np.float32), (0, 0), sigmaX=.6, sigmaY=26) * 5, 0, 1); out[:, k * w:(k + 1) * w, 3] = np.clip(a * 1.15, 0, 1)
    im = (np.clip(out, 0, 1) * 255).astype(np.uint8); cv2.imwrite('../tex_hair.png', im[..., [2, 1, 0, 3]])
    ram = np.array([[.18, .045, .010], [.42, .125, .026], [.66, .255, .070]]); t = out[..., 0]; c = np.where(t[..., None] < .5, ram[0] + (ram[1] - ram[0]) * t[..., None] * 2, ram[1] + (ram[2] - ram[1]) * (t[..., None] * 2 - 1)) * (.45 + .55 * out[..., 1:2]); c = np.clip(c, 0, 1) ** (1 / 2.2); cv2.imwrite('../prev_hair.png', (np.dstack([c[..., ::-1], out[..., 3]]) * 255).astype(np.uint8)); print('cover', [round(float(out[:H // 2, k * w:(k + 1) * w, 3].mean()), 2) for k in range(N)])
