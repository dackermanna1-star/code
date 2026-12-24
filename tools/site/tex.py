"""Textures of the works -> PNG stacks for encode. usage: tex.py site.pkl OUT part   (part: layers | models | control | sky)"""
import sys, os, pickle, math, numpy as np, cv2, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SRC = os.environ["SITE_SRC"]; pk, OUT, part = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); rd = lambda f, k=1: cv2.imread(f, cv2.IMREAD_UNCHANGED)
def rgb(f): a = rd(f); a = a if a.ndim == 3 else np.dstack([a] * 3); return (a[..., 2::-1].astype(np.float32) / (65535. if a.dtype == np.uint16 else 255.))
def gray(f): a = rd(f); a = a if a.ndim == 2 else a[..., 2 if a.shape[2] > 2 else 0]; return a.astype(np.float32) / (65535. if a.dtype == np.uint16 else 255.)
def save(n, a): cv2.imwrite(f"{OUT}/{n}.png", (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)[..., [2, 1, 0, 3]])
def ctile(N=1024):
    r = np.random.default_rng(3); h = np.ones((N, N), np.float32)
    for k, n, s0, s1 in ((0, 5200, 1.2, 3.2), (1, 900, 3, 7)):
        L = np.zeros((N * 2, N * 2), np.float32)
        for x, y, a, s in zip(r.random(n) * N, r.random(n) * N, r.random(n) * math.pi, r.uniform(s0, s1, n)):
            for ox in (0, N): [cv2.ellipse(L, (int(x + ox), int(y + oy)), (max(1, int(s * (2.6 if k else 1))), max(1, int(s * .6 if k else s))), math.degrees(a), 0, 360, 1., -1, cv2.LINE_AA) for oy in (0, N)]
        h -= cv2.GaussianBlur(L, (0, 0), .7)[N // 2:N // 2 + N, N // 2:N // 2 + N] * (.8 if k else .55)
    h = h.clip(0, 1); f = r.random((N, N), np.float32); f = cv2.GaussianBlur(f, (0, 0), 1.2); h2 = h * .9 + (f - .5) * 1.; gx, gy = cv2.Sobel(h2, cv2.CV_32F, 1, 0, borderType=cv2.BORDER_REFLECT) * .35, cv2.Sobel(h2, cv2.CV_32F, 0, 1, borderType=cv2.BORDER_REFLECT) * .35; n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True); c = np.array([.62, .60, .54], np.float32) * (.45 + .55 * h[..., None]) * (.96 + .3 * (f[..., None] - .5)); return c ** (1 / 2.2), n[..., :2] * .5 + .5, h2.clip(0, 1), np.full((N, N), .95, np.float32)
if part == "layers":
    import mats
    for i, k in enumerate(mats.LAYERS):
        d = f"{SRC}/src/tx/{k}"
        if k == "ctile": c, n, h, r = ctile()
        else: c, n, h, r = rgb(f"{d}/c.jpg"), rgb(f"{d}/n.jpg")[..., :2], gray(f"{d}/h.jpg"), gray(f"{d}/r.jpg"); a = gray(f"{d}/a.jpg"); lo, hi = np.percentile(h, 1), np.percentile(h, 99); h = ((h - lo) / max(hi - lo, 1e-3)).clip(0, 1); c = (c ** 2.2 * (.55 + .45 * a[..., None])) ** (1 / 2.2)
        r = (.5 + (r - r.mean()) * 1.1).clip(0, 1); save(f"sc_{i:02d}", np.dstack([c, r])); save(f"sn_{i:02d}", np.dstack([n, h, r]))
    json.dump([float(np.mean(1)) for _ in mats.LAYERS], open(f"{OUT}/gain.json", "w")); print(len(mats.LAYERS), "layers")
if part == "models":
    S = pickle.load(open(pk, "rb")); L = S.nlay; C = np.zeros((L, 1024, 1024, 4), np.float32); N = np.zeros_like(C); C[..., 3] = 1; N[...] = (.5, .5, .7, 0)
    for k, c in S.cellsrc.items():
        l, x, y, s = S.cells[k]; f = lambda a: cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA); col = f(rgb(c["c"])) if c["c"] else np.ones((s, s, 3)) * np.array(c["bc"][:3]) ** (1 / 2.2); al = f(gray(c["alpha"])) if c["alpha"] else np.ones((s, s)); arm = f(rgb(c["r"])) if c["r"] else np.dstack([np.ones((s, s)), np.full((s, s), .6), np.zeros((s, s))]); nr = f(rgb(c["n"])) if c["n"] else np.dstack([np.full((s, s), .5)] * 2 + [np.ones((s, s))])
        if c["alpha"]:   # keep leaf colour under the cut-out so mips do not turn grey
            m = (al > .5)[..., None]; b, w = col * m, m.astype(np.float32)
            for r in (3, 9, 27, 81): bb, ww = cv2.blur(b, (r, r)), cv2.blur(w.astype(np.float32), (r, r)); ww = ww[..., None] if ww.ndim == 2 else ww; e = w < .02; b = np.where(e, bb, b); w = np.where(e, ww, w)
            col = b / np.maximum(w, 1e-4)
        C[l, y:y + s, x:x + s] = np.dstack([(col ** 2.2 * (.6 + .4 * arm[..., :1])) ** (1 / 2.2), al]); N[l, y:y + s, x:x + s] = np.dstack([nr[..., 0], nr[..., 1], arm[..., 1], arm[..., 2]])
    for i in range(L): save(f"mc_{i:02d}", C[i]); save(f"mn_{i:02d}", N[i])
    print(L, "model layers", len(S.cellsrc), "materials")
if part == "control":
    import atlas; S = pickle.load(open(pk, "rb")); c = atlas.control(S, 2); r = np.random.default_rng(0); c = c + (r.random(c.shape, np.float32) - .5) / 255; save("ctl", c); print("control", c.shape, c.mean((0, 1)))
if part == "sky":
    os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"; import scene; s = scene.sky(4096); R = 4.; print("sky max", s.max(), (s > R).mean()); save("sky", np.dstack([(s / R).clip(0, 1) ** (1 / 2.2), np.ones(s.shape[:2])]))
