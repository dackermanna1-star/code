"""The knapper's hands (Kuijt, Fajardo, Roussel and Soressi 2025, CC BY 4.0), lifted off a sunny patio and set down beside a fire.

usage: hands.py FRAMES MASKS OUT FPS A:B:SPEED [A:B:SPEED ...]      SPEED 1 = one film frame per output frame, .5 = half as fast (the frames between are made by following the motion)
"""
import sys, os, glob, cv2, numpy as np
from concurrent.futures import ThreadPoolExecutor
F, M, O, FPS = sys.argv[1:5]; SEG = [tuple(float(v) for v in s.split(":")) for s in sys.argv[5:]]; os.makedirs(O, exist_ok=True); cv2.setNumThreads(1)
KEYS = sorted(int(os.path.basename(f)[:5]) for f in glob.glob(M + "/*.png")); W, H = 1920, 1080; X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32)); S = 2
frame = lambda i: cv2.imread(f"{F}/{i:05d}.jpg"); g_ = lambda im: cv2.cvtColor(cv2.resize(im, (W // S, H // S), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
def flow(a, b): d = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f = d.calc(a, b, None); return cv2.resize(f, (W, H), interpolation=cv2.INTER_LINEAR) * S
def pull(im, f, k=1.0): return cv2.remap(im, X + f[..., 0] * k, Y + f[..., 1] * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def mask(i, im):
    """hands, stones and hide for any frame: the nearest cut-out frames, carried along by the motion"""
    a = max([k for k in KEYS if k <= i], default=KEYS[0]); b = min([k for k in KEYS if k >= i], default=KEYS[-1])
    if a == i or b == i: m = cv2.imread(f"{M}/{i:05d}.png").astype(np.float32) / 255
    else: g = g_(im); A, B = [pull(cv2.imread(f"{M}/{k:05d}.png").astype(np.float32) / 255, flow(g, g_(frame(k)))) for k in (a, b)]; u = (i - a) / max(1, b - a) if b > a else 0; m = A * (1 - u) + B * u
    return m
def refine(al, im): g = im.astype(np.float32) / 255; r = 9; bf = lambda q: cv2.blur(q, (2 * r + 1, 2 * r + 1)); G = g.mean(2); mg, ma = bf(G), bf(al); cov = bf(G * al) - mg * ma; var = bf(G * G) - mg * mg; a = cov / (var + 1e-3); b = ma - a * mg; q = bf(a) * G + bf(b); e = cv2.dilate(al, np.ones((9, 9))) - cv2.erode(al, np.ones((9, 9))); return np.clip(al * (1 - e) + q * e, 0, 1)
def travel():
    """how the head camera moves over the ground: one small affine step per frame, from the background alone"""
    f = f"{O.rstrip('/')}_move.npz"
    if os.path.exists(f): return dict(np.load(f))
    out = {}
    for a, b, sp in SEG:
        A = np.eye(3); g0 = g_(frame(int(a))); out[str(int(a))] = A.copy()
        for i in range(int(a) + 1, int(b) + 2):
            g1 = g_(frame(i)); k = min(KEYS, key=lambda q: abs(q - i)); m = cv2.resize(cv2.imread(f"{M}/{k:05d}.png").max(2), (W // S, H // S)); m = 255 - cv2.dilate(m, np.ones((41, 41), np.uint8)); m[:, W // S * 45 // 100:] = 0; m = np.where(m > 200, 255, 0).astype(np.uint8); p = cv2.goodFeaturesToTrack(g0, 400, .004, 9, mask=m); D = None
            if p is not None: q, st, _ = cv2.calcOpticalFlowPyrLK(g0, g1, p, None, winSize=(25, 25)); ok = st[:, 0] > 0; D = cv2.estimateAffinePartial2D(p[ok] * S, q[ok] * S, ransacReprojThreshold=2)[0] if ok.sum() > 12 else None
            A = (np.vstack([D, [0, 0, 1]]) if D is not None else np.eye(3)) @ A; out[str(i)] = A.copy(); g0 = g1
    np.savez(f, **out); return out
EARTH = os.environ["EARTH"]; e_ = cv2.imread(EARTH)[..., ::-1].astype(np.float32) / 255; e_ = cv2.resize(e_, (2600, 2600), interpolation=cv2.INTER_AREA) ** 2.2; e_ = np.tile(e_ / float((e_ @ np.float32([.2126, .7152, .0722])).mean()), (1, 1, 1)); MOVE = None
def earth(p): i = int(p); u = p - i; A = MOVE[str(i)] * (1 - u) + MOVE[str(i + 1)] * u; return cv2.warpAffine(e_, np.float32([[1, 0, -340], [0, 1, -760], [0, 0, 1]])[:2] if False else (A @ np.float64([[1, 0, -340], [0, 1, -760], [0, 0, 1]]))[:2], (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
def look(p, im, m, t):
    """The sun is taken down, the fire comes from the upper right, and everything that is not hand, stone or hide goes dark."""
    lin = (im[..., ::-1].astype(np.float32) / 255) ** 2.2; hand, stone, hide = [np.clip(m[..., c], 0, 1) for c in range(3)]; tot = np.clip(hand + stone + hide, 1e-4, None); al = np.clip(tot, 0, 1); al = np.clip((al - .5) * 1.6 + .42, 0, 1); al = refine(al, im); hand, stone, hide = hand / tot, stone / tot, hide / tot
    l = lin @ np.float32([.2126, .7152, .0722]); big = cv2.GaussianBlur(l * al, (0, 0), 46) / (cv2.GaussianBlur(al, (0, 0), 46) + .02); flat = l * (.30 / (big + .05)) ** .55; l2 = np.clip(flat, 0, 3) ** 1.22                                  # the hard bars of sun even out
    c = np.clip(lin / (l[..., None] + 4e-3), .25, 1.75); sat = (.55 * hand + .25 * stone + .75 * hide)[..., None]; c = 1 + (c - 1) * sat; k = 1.0 * hand + .74 * stone + .23 * hide
    fk = 1 + .07 * np.sin(t * 9.1) + .05 * np.sin(t * 14.7 + 1.3) + .06 * np.sin(t * 5.3 + .4) + .03 * np.sin(t * 23); px, py = 1240 + 18 * np.sin(t * 6.1), 330 + 14 * np.sin(t * 7.7); L = 1.35 / (1 + (np.hypot(X - px, (Y - py) * 1.12) / 520) ** 2.5); edge = cv2.GaussianBlur(al, (0, 0), 26); shade = .55 + .45 * np.clip(2 * edge - .6, 0, 1); warm = np.float32([1.30, .84, .47]); f = (l2 * k * L * fk * shade * 1.75)[..., None] * c * warm
    sh = cv2.GaussianBlur(al, (0, 0), 40); g = earth(p) * (.040 * L ** 1.25 * fk * (1 - .85 * sh))[..., None] * warm; bot = np.clip((H * .985 - Y) / (H * .20), 0, 1); bot = (bot * bot * (3 - 2 * bot))[..., None]; f = f * al[..., None] * bot + g * (1 - al[..., None]) * bot
    f = f + cv2.GaussianBlur(np.clip(f - .55, 0, 2), (0, 0), 18) * .35; f = 1 - np.exp(-1.35 * f); return (np.clip(f, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)[..., ::-1]
def one(job):
    n, p = job; i = int(p); u = p - i; t = n / float(FPS); A = frame(i); MA = refineless = mask(i, A)
    if u > .04:
        B = frame(i + 1); MB = mask(i + 1, B); a, b = g_(A), g_(B); fa, fb = flow(a, b), flow(b, a); IA, IB = pull(A, fb, u), pull(B, fa, 1 - u); im = (IA.astype(np.float32) * (1 - u) + IB.astype(np.float32) * u); m = pull(MA, fb, u) * (1 - u) + pull(MB, fa, 1 - u) * u; A, MA = im.astype(np.uint8), m
    cv2.imwrite(f"{O}/{n + 1:05d}.jpg", look(p, A, MA, t), [cv2.IMWRITE_JPEG_QUALITY, 94])
MOVE = travel(); J = []
for a, b, sp in SEG:
    p = a
    while p <= b: J.append((len(J), p)); p += sp
if os.environ.get("ONLY"): J = [J[int(k)] for k in os.environ["ONLY"].split(",")]
with ThreadPoolExecutor(int(os.environ.get("J", 2))) as ex: list(ex.map(one, J))
open(O + "/fps", "w").write(FPS); print(len(J), "frames")
